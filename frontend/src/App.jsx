import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import LoginPage from "./LoginPage";
import SupplierForm from "./components/SupplierForm";
import SupplierTable from "./components/SupplierTable";
import {
  login as loginAuth,
  verifyMfa as verifyMfaAuth,
  register as registerAuth,
  logout as logoutAuth,
  fetchMe,
  updateProfile as updateProfileAuth,
  changePassword as changePasswordAuth,
  setupTotp,
  enableTotp,
  disableTotp,
  forgotPassword as forgotPasswordAuth,
  resetPassword as resetPasswordAuth,
} from "./api/authApi";
import {
  fetchSuppliers,
  fetchSupplierHistory,
  createSupplier,
  updateSupplier,
  softDeleteSupplier,
  fetchStats,
  exportSuppliers,
  previewImportSuppliers,
  importSuppliers,
  fetchContracts,
  createContract,
  updateContract,
  deleteContract,
  fetchPerformance,
  createPerformance,
  updatePerformance,
  deletePerformance,
  fetchMessages,
  sendMessage,
  markMessageRead,
} from "./api/supplierApi";
import { fetchUsers, updateUserRole, deleteUser } from "./api/userApi";
import {
  clearSession as clearStoredSession,
  getAccessToken,
  getRefreshToken,
  setSession,
} from "./api/client";

const DEFAULT_QUERY = {
  page: 1,
  limit: 10,
  sort: "-createdAt",
  status: "",
  search: "",
  city: "",
  district: "",
  contactPerson: "",
  taxCode: "",
  createdFrom: "",
  createdTo: "",
};

const DEFAULT_STATS = {
  total: 0,
  active: 0,
  inactive: 0,
  statusBreakdown: [],
  cityDistribution: [],
  monthlyTrend: [],
};

function MiniDonutChart({ data }) {
  const safeData = (data || []).filter((item) => item.value > 0);
  const total = safeData.reduce((sum, item) => sum + item.value, 0);

  if (!total) {
    return <div className="chart-empty">No data yet</div>;
  }

  const colors = ["#2563eb", "#f97316", "#14b8a6", "#a855f7"];
  let offset = 0;
  const gradient = safeData
    .map((item, index) => {
      const start = offset;
      const end = start + (item.value / total) * 100;
      offset = end;
      return `${colors[index % colors.length]} ${start}% ${end}%`;
    })
    .join(", ");

  return (
    <div className="donut-wrap">
      <div
        className="donut-chart"
        style={{ background: `conic-gradient(${gradient})` }}
      >
        <div className="donut-center">
          <strong>{total}</strong>
          <span>Suppliers</span>
        </div>
      </div>

      <div className="chart-legend">
        {safeData.map((item, index) => (
          <div key={item.label} className="legend-item">
            <span
              className="legend-dot"
              style={{ background: colors[index % colors.length] }}
            />
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function BarChart({ data }) {
  const safeData = data || [];
  const maxValue = Math.max(...safeData.map((item) => item.value), 0);

  if (!maxValue) {
    return <div className="chart-empty">No data yet</div>;
  }

  return (
    <div className="bar-chart">
      {safeData.map((item) => (
        <div key={item.label} className="bar-row">
          <div className="bar-meta">
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{ width: `${Math.max((item.value / maxValue) * 100, 8)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function ColumnChart({ data }) {
  const safeData = data || [];
  const maxValue = Math.max(...safeData.map((item) => item.value), 0);

  if (!maxValue) {
    return <div className="chart-empty">No data yet</div>;
  }

  return (
    <div className="column-chart">
      {safeData.map((item) => (
        <div key={item.label} className="column-item">
          <span className="column-value">{item.value}</span>
          <div className="column-track">
            <div
              className="column-fill"
              style={{ height: `${Math.max((item.value / maxValue) * 100, 10)}%` }}
            />
          </div>
          <span className="column-label">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function ImportPreview({ preview }) {
  if (!preview) {
    return null;
  }

  return (
    <div className="panel import-preview-panel">
      <div className="panel-header">
        <div>
          <p className="panel-title">Import preview</p>
          <p className="panel-subtitle">
            Review valid rows before writing to database.
          </p>
        </div>
      </div>

      <div className="preview-summary-grid">
        <div className="status-card">
          <span className="status-label">Rows</span>
          <strong>{preview.summary.totalRows}</strong>
        </div>
        <div className="status-card">
          <span className="status-label">Valid</span>
          <strong>{preview.summary.validRows}</strong>
        </div>
        <div className="status-card inactive-card">
          <span className="status-label">Invalid</span>
          <strong>{preview.summary.invalidRows}</strong>
        </div>
      </div>

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Action</th>
              <th>Code</th>
              <th>Name</th>
              <th>Email</th>
              <th>City</th>
              <th>Status</th>
              <th>Issues</th>
            </tr>
          </thead>
          <tbody>
            {preview.rows.slice(0, 8).map((row) => (
              <tr key={`${row.index}-${row.supplierCode}`}>
                <td>{row.index}</td>
                <td>{row.action}</td>
                <td>{row.supplierCode || "-"}</td>
                <td>{row.name || "-"}</td>
                <td>{row.email || "-"}</td>
                <td>{row.city || "-"}</td>
                <td>{row.valid ? "Ready" : "Error"}</td>
                <td>{row.issues.length ? row.issues.join("; ") : "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {preview.rows.length > 8 && (
        <p className="import-note">
          Showing first 8 rows. Total rows reviewed: {preview.rows.length}.
        </p>
      )}
    </div>
  );
}

function HistoryModal({ data, loading, onClose }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel history-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Supplier history</h2>
            {data && (
              <p className="panel-subtitle">
                {data.supplierCode} - {data.name}
              </p>
            )}
          </div>
          <button className="close-button" onClick={onClose}>
            &times;
          </button>
        </div>

        {loading ? (
          <div className="empty-state">Loading history...</div>
        ) : !data?.history?.length ? (
          <div className="empty-state">No change history yet.</div>
        ) : (
          <div className="history-list">
            {data.history.map((entry, index) => (
              <article key={`${entry.changedAt}-${index}`} className="history-item">
                <div className="history-item-header">
                  <strong>{entry.action}</strong>
                  <span>{new Date(entry.changedAt).toLocaleString()}</span>
                </div>
                <p className="history-meta">
                  {entry.changedBy?.displayName || entry.changedBy?.email || "System"} |{" "}
                  {entry.source || "web"}
                </p>
                {entry.note ? <p className="history-note">{entry.note}</p> : null}
                <div className="history-change-list">
                  {(entry.changes || []).map((change, changeIndex) => (
                    <div
                      key={`${change.field}-${changeIndex}`}
                      className="history-change-row"
                    >
                      <strong>{change.label}</strong>
                      <span>{change.oldValue || "-"}</span>
                      <span className="history-arrow">-></span>
                      <span>{change.newValue || "-"}</span>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SecurityModal({
  user,
  loading,
  setupData,
  qrCodeDataUrl,
  statusMessage,
  setupCode,
  disableCode,
  onSetupCodeChange,
  onDisableCodeChange,
  onStartSetup,
  onEnableTotp,
  onDisableTotp,
  onClose,
}) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel security-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Account security</h2>
            <p className="panel-subtitle">
              Configure Google Authenticator TOTP for {user?.email}.
            </p>
          </div>
          <button className="close-button" onClick={onClose}>
            &times;
          </button>
        </div>

        {statusMessage ? (
          <div className="security-status-message">{statusMessage}</div>
        ) : null}

        <div className="security-card-grid">
          <article className="panel security-card">
            <p className="panel-title">TOTP status</p>
            <p className="panel-subtitle">
              {user?.totpEnabled
                ? "Two-factor authentication is enabled."
                : "Two-factor authentication is currently disabled."}
            </p>
            {!user?.totpEnabled ? (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={onStartSetup}
                  disabled={loading}
                >
                  {loading ? "Generating..." : "Generate setup secret"}
                </button>
                {setupData && (
                  <div className="totp-setup-box">
                    {qrCodeDataUrl && (
                      <div className="totp-qr-wrap">
                        <img
                          src={qrCodeDataUrl}
                          alt="Google Authenticator QR code"
                          className="totp-qr-image"
                        />
                        <p className="text-muted">
                          Scan this QR with Google Authenticator.
                        </p>
                      </div>
                    )}
                    <p>
                      Add this account manually in Google Authenticator:
                    </p>
                    <p><strong>Issuer:</strong> {setupData.issuer}</p>
                    <p><strong>Account:</strong> {setupData.email}</p>
                    <p><strong>Secret:</strong> <code>{setupData.secret}</code></p>
                    <p className="text-muted">OTPAuth URL:</p>
                    <code className="totp-uri">{setupData.otpauthUrl}</code>
                    <label>
                      Verification code
                      <input
                        value={setupCode}
                        onChange={(e) => onSetupCodeChange(e.target.value)}
                        placeholder="Enter 6-digit code"
                      />
                    </label>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={onEnableTotp}
                      disabled={loading}
                    >
                      Enable TOTP
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="totp-disable-box">
                <label>
                  Current TOTP code
                  <input
                    value={disableCode}
                    onChange={(e) => onDisableCodeChange(e.target.value)}
                    placeholder="Enter 6-digit code"
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={onDisableTotp}
                  disabled={loading}
                >
                  Disable TOTP
                </button>
              </div>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}

const ModalStyles = () => (
  <style>{`
    .enhanced-modal-list {
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-height: 400px;
      overflow-y: auto;
      margin-bottom: 24px;
      padding-right: 8px;
    }
    .enhanced-modal-list::-webkit-scrollbar { width: 6px; }
    .enhanced-modal-list::-webkit-scrollbar-track { background: #f1f5f9; border-radius: 4px; }
    .enhanced-modal-list::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
    .enhanced-modal-list::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
    
    .enhanced-card {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 16px;
      background: #ffffff;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
      transition: all 0.2s ease;
    }
    .enhanced-card:hover {
      box-shadow: 0 4px 6px rgba(0,0,0,0.05);
      border-color: #cbd5e1;
    }
    .enhanced-card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid #f1f5f9;
    }
    .enhanced-card-title {
      font-weight: 600;
      font-size: 1.1rem;
      color: #0f172a;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .enhanced-card-body {
      font-size: 0.95rem;
      color: #475569;
      line-height: 1.5;
    }
    .enhanced-card-actions {
      display: flex;
      gap: 8px;
      margin-top: 16px;
      padding-top: 12px;
      border-top: 1px dashed #f1f5f9;
    }
    .msg-unread { border-left: 4px solid #3b82f6; background: #eff6ff; }
    .msg-read { border-left: 4px solid #e2e8f0; }
    
    .metric-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 12px;
      margin-bottom: 12px;
      background: #f8fafc;
      padding: 12px;
      border-radius: 6px;
      border: 1px solid #f1f5f9;
    }
    .metric-item { display: flex; flex-direction: column; gap: 4px; }
    .metric-label { font-size: 0.75rem; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
    .metric-value { font-weight: 700; color: #0f172a; font-size: 1.1rem; }
  `}</style>
);

function ContractModal({ supplier, contracts, loading, onSave, onDelete, onClose }) {
  const [form, setForm] = useState({
    contractNumber: "",
    startDate: "",
    endDate: "",
    terms: "",
    value: "",
    currency: "VND",
    status: "active",
    renewalReminder: true,
  });
  const [editing, setEditing] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
    setForm({
      contractNumber: "",
      startDate: "",
      endDate: "",
      terms: "",
      value: "",
      currency: "VND",
      status: "active",
      renewalReminder: true,
    });
    setEditing(false);
  };

  const handleEdit = (contract) => {
    setForm(contract);
    setEditing(true);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel contract-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Contracts for {supplier?.name}</h2>
            <p className="panel-subtitle">Manage contracts with this supplier.</p>
          </div>
          <button className="close-button" onClick={onClose}>&times;</button>
        </div>
        <ModalStyles />

        <div className="enhanced-modal-list">
          {loading ? (
            <div className="empty-state">Loading contracts...</div>
          ) : !contracts?.length ? (
            <div className="empty-state">No contracts yet.</div>
          ) : (
            contracts.map((contract) => (
              <div key={contract._id} className="enhanced-card">
                <div className="enhanced-card-header">
                  <div className="enhanced-card-title">📝 {contract.contractNumber}</div>
                  <span className={`status-pill ${contract.status}`}>{contract.status}</span>
                </div>
                <div className="enhanced-card-body">
                  <p style={{ margin: '4px 0' }}>📅 <strong>Duration:</strong> {new Date(contract.startDate).toLocaleDateString()} &mdash; {new Date(contract.endDate).toLocaleDateString()}</p>
                  <p style={{ margin: '4px 0' }}>💰 <strong>Value:</strong> {Number(contract.value).toLocaleString()} {contract.currency}</p>
                  {contract.terms && <p style={{ margin: '12px 0 0 0', padding: '10px', background: '#f8fafc', borderRadius: '6px', fontSize: '0.9em', border: '1px solid #f1f5f9' }}>{contract.terms}</p>}
                </div>
                <div className="enhanced-card-actions">
                  <button className="btn btn-outline btn-sm" onClick={() => handleEdit(contract)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => onDelete(contract._id)}>Delete</button>
                </div>
              </div>
            ))
          )}
        </div>

        <form className="contract-form" onSubmit={handleSubmit}>
          <h3>{editing ? "Edit Contract" : "Add New Contract"}</h3>
          <div className="form-grid">
            <label>
              Contract Number <span className="required">*</span>
              <input required value={form.contractNumber} onChange={(e) => setForm({ ...form, contractNumber: e.target.value })} />
            </label>
            <label>
              Start Date <span className="required">*</span>
              <input required type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </label>
            <label>
              End Date <span className="required">*</span>
              <input required type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </label>
            <label>
              Value
              <input type="number" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
            </label>
            <label>
              Currency
              <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                <option value="VND">VND</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </label>
            <label>
              Status
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="active">Active</option>
                <option value="expired">Expired</option>
                <option value="terminated">Terminated</option>
              </select>
            </label>
          </div>
          <label>
            Terms
            <textarea value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} />
          </label>
          <label>
            <input type="checkbox" checked={form.renewalReminder} onChange={(e) => setForm({ ...form, renewalReminder: e.target.checked })} />
            Renewal Reminder
          </label>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary">{editing ? "Update" : "Add"} Contract</button>
            {editing && <button type="button" className="btn btn-secondary" onClick={() => { setEditing(false); setForm({ contractNumber: "", startDate: "", endDate: "", terms: "", value: "", currency: "VND", status: "active", renewalReminder: true }); }}>Cancel</button>}
          </div>
        </form>
      </div>
    </div>
  );
}

function PerformanceModal({ supplier, performance, loading, onSave, onDelete, onClose }) {
  const [form, setForm] = useState({
    period: "",
    onTimeDelivery: "",
    qualityScore: "",
    responsiveness: "",
    overallRating: "",
    notes: "",
  });
  const [editing, setEditing] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
    setForm({
      period: "",
      onTimeDelivery: "",
      qualityScore: "",
      responsiveness: "",
      overallRating: "",
      notes: "",
    });
    setEditing(false);
  };

  const handleEdit = (perf) => {
    setForm(perf);
    setEditing(true);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel performance-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Performance for {supplier?.name}</h2>
            <p className="panel-subtitle">Track supplier performance metrics.</p>
          </div>
          <button className="close-button" onClick={onClose}>&times;</button>
        </div>
        <ModalStyles />

        <div className="enhanced-modal-list">
          {loading ? (
            <div className="empty-state">Loading performance...</div>
          ) : !performance?.length ? (
            <div className="empty-state">No performance records yet.</div>
          ) : (
            performance.map((perf) => (
              <div key={perf._id} className="enhanced-card">
                <div className="enhanced-card-header">
                  <div className="enhanced-card-title">📊 {perf.period}</div>
                  <span className="status-pill" style={{ background: '#dbeafe', color: '#1e40af' }}>Rating: {perf.overallRating}/5</span>
                </div>
                <div className="enhanced-card-body">
                  <div className="metric-grid">
                    <div className="metric-item"><span className="metric-label">On-time</span><span className="metric-value">{perf.onTimeDelivery}%</span></div>
                    <div className="metric-item"><span className="metric-label">Quality</span><span className="metric-value">{perf.qualityScore}%</span></div>
                    <div className="metric-item"><span className="metric-label">Responsiveness</span><span className="metric-value">{perf.responsiveness}%</span></div>
                  </div>
                  {perf.notes && <p style={{ fontStyle: 'italic', margin: '8px 0 0 0', color: '#64748b' }}>"{perf.notes}"</p>}
                </div>
                <div className="enhanced-card-actions">
                  <button className="btn btn-outline btn-sm" onClick={() => handleEdit(perf)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => onDelete(perf._id)}>Delete</button>
                </div>
              </div>
            ))
          )}
        </div>

        <form className="performance-form" onSubmit={handleSubmit}>
          <h3>{editing ? "Edit Performance" : "Add New Performance Record"}</h3>
          <div className="form-grid">
            <label>
              Period <span className="required">*</span>
              <input required value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} placeholder="e.g., 2023-Q1" />
            </label>
            <label>
              On-time Delivery (%)
              <input type="number" min="0" max="100" value={form.onTimeDelivery} onChange={(e) => setForm({ ...form, onTimeDelivery: e.target.value })} />
            </label>
            <label>
              Quality Score (%)
              <input type="number" min="0" max="100" value={form.qualityScore} onChange={(e) => setForm({ ...form, qualityScore: e.target.value })} />
            </label>
            <label>
              Responsiveness (%)
              <input type="number" min="0" max="100" value={form.responsiveness} onChange={(e) => setForm({ ...form, responsiveness: e.target.value })} />
            </label>
            <label>
              Overall Rating (1-5)
              <input type="number" min="1" max="5" value={form.overallRating} onChange={(e) => setForm({ ...form, overallRating: e.target.value })} />
            </label>
          </div>
          <label>
            Notes
            <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </label>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary">{editing ? "Update" : "Add"} Record</button>
            {editing && <button type="button" className="btn btn-secondary" onClick={() => { setEditing(false); setForm({ period: "", onTimeDelivery: "", qualityScore: "", responsiveness: "", overallRating: "", notes: "" }); }}>Cancel</button>}
          </div>
        </form>
      </div>
    </div>
  );
}

function MessageModal({ supplier, messages, loading, onSend, onMarkRead, onClose }) {
  const [form, setForm] = useState({
    subject: "",
    content: "",
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSend(form);
    setForm({ subject: "", content: "" });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel message-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>Messages for {supplier?.name}</h2>
            <p className="panel-subtitle">Communicate with this supplier.</p>
          </div>
          <button className="close-button" onClick={onClose}>&times;</button>
        </div>
        <ModalStyles />

        <div className="enhanced-modal-list">
          {loading ? (
            <div className="empty-state">Loading messages...</div>
          ) : !messages?.length ? (
            <div className="empty-state">No messages yet.</div>
          ) : (
            messages.map((msg) => (
              <div key={msg._id} className={`enhanced-card ${msg.read ? 'msg-read' : 'msg-unread'}`}>
                <div className="enhanced-card-header" style={{ marginBottom: '8px', paddingBottom: '8px' }}>
                  <div className="enhanced-card-title">✉️ {msg.subject}</div>
                  <span style={{ fontSize: '0.85rem', color: '#64748b' }}>{new Date(msg.createdAt).toLocaleString()}</span>
                </div>
                <div className="enhanced-card-body" style={{ whiteSpace: 'pre-wrap' }}>
                  {msg.content}
                </div>
                {!msg.read && (
                  <div className="enhanced-card-actions">
                    <button className="btn btn-outline btn-sm" onClick={() => onMarkRead(msg._id)}>Mark as Read</button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <form className="message-form" onSubmit={handleSubmit}>
          <h3>Send New Message</h3>
          <label>
            Subject <span className="required">*</span>
            <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          </label>
          <label>
            Content <span className="required">*</span>
            <textarea required value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          </label>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary">Send Message</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ProfileView({
  user,
  profileForm,
  passwordForm,
  profileLoading,
  passwordLoading,
  onProfileChange,
  onPasswordChange,
  onSaveProfile,
  onChangePassword,
  onBack,
}) {
  return (
    <section className="profile-layout">
      <article className="panel profile-card">
        <div className="panel-header">
          <div>
            <p className="panel-title">My profile</p>
            <p className="panel-subtitle">
              Update your account details shown across the system.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            onClick={onBack}
          >
            Back to dashboard
          </button>
        </div>

        <div className="profile-summary">
          <div>
            <span className="status-label">Current role</span>
            <strong>{user?.role}</strong>
          </div>
          <div>
            <span className="status-label">Two-factor auth</span>
            <strong>{user?.totpEnabled ? "Enabled" : "Disabled"}</strong>
          </div>
        </div>

        <div className="form-grid">
          <label>
            Display name
            <input
              value={profileForm.displayName}
              onChange={(e) => onProfileChange("displayName", e.target.value)}
              placeholder="Your full name"
            />
          </label>
          <label>
            Email
            <input
              type="email"
              value={profileForm.email}
              onChange={(e) => onProfileChange("email", e.target.value)}
              placeholder="you@example.com"
            />
          </label>
          <label>
            Phone
            <input
              value={profileForm.phone}
              onChange={(e) => onProfileChange("phone", e.target.value)}
              placeholder="Phone number"
            />
          </label>
          <label>
            Department
            <input
              value={profileForm.department}
              onChange={(e) => onProfileChange("department", e.target.value)}
              placeholder="Security, Procurement..."
            />
          </label>
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onSaveProfile}
            disabled={profileLoading}
          >
            {profileLoading ? "Saving..." : "Save profile"}
          </button>
        </div>
      </article>

      <article className="panel profile-card">
        <div className="panel-header">
          <div>
            <p className="panel-title">Change password</p>
            <p className="panel-subtitle">
              Enter your current password before setting a new one.
            </p>
          </div>
        </div>

        <div className="profile-password-grid">
          <label>
            Current password
            <input
              type="password"
              value={passwordForm.currentPassword}
              onChange={(e) =>
                onPasswordChange("currentPassword", e.target.value)
              }
              placeholder="Current password"
            />
          </label>
          <label>
            New password
            <input
              type="password"
              value={passwordForm.newPassword}
              onChange={(e) => onPasswordChange("newPassword", e.target.value)}
              placeholder="At least 6 characters"
            />
          </label>
          <label>
            Confirm new password
            <input
              type="password"
              value={passwordForm.confirmPassword}
              onChange={(e) =>
                onPasswordChange("confirmPassword", e.target.value)
              }
              placeholder="Re-enter new password"
            />
          </label>
        </div>

        <p className="profile-note">
          Changing your password refreshes your session and keeps your role,
          MFA, and account settings intact.
        </p>

        <div className="form-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onChangePassword}
            disabled={passwordLoading}
          >
            {passwordLoading ? "Updating..." : "Update password"}
          </button>
        </div>
      </article>
    </section>
  );
}

function App() {
  const clearSession = () => {
    clearStoredSession();
  };

  const [user, setUser] = useState(() => {
    try {
      const savedToken = localStorage.getItem("supplier-token");
      if (!savedToken) {
        return null;
      }
      return JSON.parse(localStorage.getItem("supplier-user") || "null");
    } catch {
      return null;
    }
  });
  const [suppliers, setSuppliers] = useState([]);
  const [query, setQuery] = useState(DEFAULT_QUERY);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    pages: 1,
    limit: 10,
  });
  const [stats, setStats] = useState(DEFAULT_STATS);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [message, setMessage] = useState("");
  const [importFile, setImportFile] = useState(null);
  const [importErrors, setImportErrors] = useState([]);
  const [importPreview, setImportPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [currentView, setCurrentView] = useState("dashboard");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [exportFormat, setExportFormat] = useState("xlsx");
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyData, setHistoryData] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [totpLoading, setTotpLoading] = useState(false);
  const [totpSetupData, setTotpSetupData] = useState(null);
  const [totpQrCode, setTotpQrCode] = useState("");
  const [totpSetupCode, setTotpSetupCode] = useState("");
  const [totpDisableCode, setTotpDisableCode] = useState("");
  const [securityStatusMessage, setSecurityStatusMessage] = useState("");
  const [profileForm, setProfileForm] = useState({
    displayName: "",
    email: "",
    phone: "",
    department: "",
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [profileLoading, setProfileLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [contracts, setContracts] = useState([]);
  const [performance, setPerformance] = useState([]);
  const [messages, setMessages] = useState([]);
  const [contractModalOpen, setContractModalOpen] = useState(false);
  const [performanceModalOpen, setPerformanceModalOpen] = useState(false);
  const [messageModalOpen, setMessageModalOpen] = useState(false);
  const [selectedContract, setSelectedContract] = useState(null);
  const [selectedPerformance, setSelectedPerformance] = useState(null);
  const [contractForm, setContractForm] = useState({
    contractNumber: "",
    startDate: "",
    endDate: "",
    terms: "",
    value: "",
    currency: "VND",
    status: "active",
    renewalReminder: true,
  });
  const [performanceForm, setPerformanceForm] = useState({
    period: "",
    onTimeDelivery: "",
    qualityScore: "",
    responsiveness: "",
    overallRating: "",
    notes: "",
  });
  const [messageForm, setMessageForm] = useState({
    subject: "",
    content: "",
    attachments: [],
  });
  const [loadingContracts, setLoadingContracts] = useState(false);
  const [loadingPerformance, setLoadingPerformance] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const fileInputRef = useRef(null);
  const hasValidatedSessionRef = useRef(false);
  const isAdmin = user?.role === "admin";
  const canManageSuppliers = ["admin", "editor"].includes(user?.role);
  const token = getAccessToken();

  const handleAuthError = (error) => {
    const errorMessage = (error?.message || "").toLowerCase();
    if (
      !errorMessage.includes("unauthorized") &&
      !errorMessage.includes("refresh token")
    ) {
      return false;
    }

    clearSession();
    setUser(null);
    setSuppliers([]);
    setUsers([]);
    setMessage("Your session has expired. Please sign in again.");
    return true;
  };

  const memoizedQuery = useMemo(() => ({ ...query }), [query]);

  const loadSuppliers = async () => {
    setLoading(true);
    try {
      const result = await fetchSuppliers(memoizedQuery, token);
      setSuppliers(result.data || []);
      setPagination(
        result.pagination || { total: 0, page: 1, pages: 1, limit: 10 },
      );
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Could not load suppliers");
      }
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const result = await fetchStats(token);
      setStats({ ...DEFAULT_STATS, ...result });
    } catch (error) {
      handleAuthError(error);
    }
  };

  const loadContracts = async (supplierId) => {
    setLoadingContracts(true);
    try {
      const result = await fetchContracts(supplierId, token);
      setContracts(result || []);
    } catch (error) {
      handleAuthError(error);
    } finally {
      setLoadingContracts(false);
    }
  };

  const loadPerformance = async (supplierId) => {
    setLoadingPerformance(true);
    try {
      const result = await fetchPerformance(supplierId, token);
      setPerformance(result || []);
    } catch (error) {
      handleAuthError(error);
    } finally {
      setLoadingPerformance(false);
    }
  };

  const loadMessages = async (supplierId) => {
    setLoadingMessages(true);
    try {
      const result = await fetchMessages(supplierId, token);
      setMessages(result || []);
    } catch (error) {
      handleAuthError(error);
    } finally {
      setLoadingMessages(false);
    }
  };

  const loadUsers = async () => {
    if (!isAdmin) {
      setUsers([]);
      return;
    }

    setUsersLoading(true);
    try {
      const result = await fetchUsers(token);
      setUsers(result.data || []);
    } catch (error) {
      handleAuthError(error);
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    loadSuppliers();
  }, [memoizedQuery, user]);

  useEffect(() => {
    if (!user) return;
    loadStats();
    loadUsers();
  }, [user, isAdmin]);

  useEffect(() => {
    if (!user || !token || hasValidatedSessionRef.current) return;
    hasValidatedSessionRef.current = true;

    const validateSession = async () => {
      try {
        const result = await fetchMe();
        setUser((currentUser) => {
          if (
            currentUser?.id === result.data?.id &&
            currentUser?.role === result.data?.role &&
            currentUser?.email === result.data?.email &&
            currentUser?.displayName === result.data?.displayName &&
            currentUser?.phone === result.data?.phone &&
            currentUser?.department === result.data?.department &&
            currentUser?.totpEnabled === result.data?.totpEnabled
          ) {
            return currentUser;
          }
          return result.data;
        });
      } catch (error) {
        handleAuthError(error);
      }
    };

    validateSession();
  }, [token, user]);

  useEffect(() => {
    if (!user) {
      setProfileForm({
        displayName: "",
        email: "",
        phone: "",
        department: "",
      });
      return;
    }

    setProfileForm({
      displayName: user.displayName || "",
      email: user.email || "",
      phone: user.phone || "",
      department: user.department || "",
    });
  }, [user]);

  useEffect(() => {
    if (!totpSetupData?.otpauthUrl) {
      setTotpQrCode("");
      return;
    }

    let cancelled = false;
    QRCode.toDataURL(totpSetupData.otpauthUrl, {
      width: 220,
      margin: 1,
    })
      .then((url) => {
        if (!cancelled) {
          setTotpQrCode(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTotpQrCode("");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [totpSetupData]);

  const resetImportState = () => {
    setImportFile(null);
    setImportErrors([]);
    setImportPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const clearSelectedImportFile = () => {
    setImportFile(null);
    setImportPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const openForm = (supplier = null) => {
    setSelectedSupplier(supplier);
    setDialogOpen(true);
  };

  const closeForm = () => {
    setSelectedSupplier(null);
    setDialogOpen(false);
  };

  const handleSave = async (supplier) => {
    try {
      if (supplier._id) {
        await updateSupplier(supplier._id, supplier, token);
        setMessage("Supplier updated successfully");
      } else {
        await createSupplier(supplier, token);
        setMessage("Supplier created successfully");
      }
      closeForm();
      loadSuppliers();
      loadStats();
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Could not save supplier");
      }
    }
  };

  const handleDelete = async (supplierId) => {
    if (!window.confirm("Soft delete this supplier?")) {
      return;
    }

    try {
      await softDeleteSupplier(supplierId, token);
      setMessage("Supplier deleted successfully");
      loadSuppliers();
      loadStats();
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Could not delete supplier");
      }
    }
  };

  const handleSaveContract = async (contract) => {
    try {
      if (selectedContract) {
        await updateContract(selectedSupplier._id, selectedContract._id, contract, token);
        setMessage("Contract updated successfully");
      } else {
        await createContract(selectedSupplier._id, contract, token);
        setMessage("Contract created successfully");
      }
      setContractModalOpen(false);
      setSelectedContract(null);
      loadContracts(selectedSupplier._id);
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Could not save contract");
      }
    }
  };

  const handleDeleteContract = async (contractId) => {
    if (!window.confirm("Delete this contract?")) {
      return;
    }

    try {
      await deleteContract(selectedSupplier._id, contractId, token);
      setMessage("Contract deleted successfully");
      loadContracts(selectedSupplier._id);
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Could not delete contract");
      }
    }
  };

  const handleSavePerformance = async (perf) => {
    try {
      if (selectedPerformance) {
        await updatePerformance(selectedSupplier._id, selectedPerformance._id, perf, token);
        setMessage("Performance record updated successfully");
      } else {
        await createPerformance(selectedSupplier._id, perf, token);
        setMessage("Performance record created successfully");
      }
      setPerformanceModalOpen(false);
      setSelectedPerformance(null);
      loadPerformance(selectedSupplier._id);
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Could not save performance record");
      }
    }
  };

  const handleDeletePerformance = async (performanceId) => {
    if (!window.confirm("Delete this performance record?")) {
      return;
    }

    try {
      await deletePerformance(selectedSupplier._id, performanceId, token);
      setMessage("Performance record deleted successfully");
      loadPerformance(selectedSupplier._id);
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Could not delete performance record");
      }
    }
  };

  const handleSendMessage = async (msg) => {
    try {
      await sendMessage(selectedSupplier._id, msg, token);
      setMessage("Message sent successfully");
      setMessageModalOpen(false);
      loadMessages(selectedSupplier._id);
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Could not send message");
      }
    }
  };

  const handleMarkMessageRead = async (messageId) => {
    try {
      await markMessageRead(selectedSupplier._id, messageId, token);
      loadMessages(selectedSupplier._id);
    } catch (error) {
      handleAuthError(error);
    }
  };

  const handleViewContracts = async (supplier) => {
    setSelectedSupplier(supplier);
    setContractModalOpen(true);
    loadContracts(supplier._id);
  };

  const handleViewPerformance = async (supplier) => {
    setSelectedSupplier(supplier);
    setPerformanceModalOpen(true);
    loadPerformance(supplier._id);
  };

  const handleViewMessages = async (supplier) => {
    setSelectedSupplier(supplier);
    setMessageModalOpen(true);
    loadMessages(supplier._id);
  };

  const handleViewHistory = async (supplier) => {
    setHistoryModalOpen(true);
    setHistoryLoading(true);
    setHistoryData({
      supplierCode: supplier.supplierCode,
      name: supplier.name,
      history: [],
    });

    try {
      const result = await fetchSupplierHistory(supplier._id, token);
      setHistoryData(result.data);
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Could not load history");
      }
    } finally {
      setHistoryLoading(false);
    }
  };

  const closeHistoryModal = () => {
    setHistoryModalOpen(false);
    setHistoryData(null);
    setHistoryLoading(false);
  };

  const openSecurityModal = () => {
    setSecurityModalOpen(true);
    setTotpSetupData(null);
    setTotpQrCode("");
    setTotpSetupCode("");
    setTotpDisableCode("");
    setSecurityStatusMessage("");
  };

  const closeSecurityModal = () => {
    setSecurityModalOpen(false);
    setTotpSetupData(null);
    setTotpQrCode("");
    setTotpSetupCode("");
    setTotpDisableCode("");
    setSecurityStatusMessage("");
    setTotpLoading(false);
  };

  const handleStartTotpSetup = async () => {
    setTotpLoading(true);
    try {
      const result = await setupTotp();
      setTotpSetupData(result.data);
      setSecurityStatusMessage("Secret generated. Scan the QR and enter the current code below.");
      setMessage("TOTP secret generated. Add it to Google Authenticator.");
    } catch (error) {
      if (!handleAuthError(error)) {
        setSecurityStatusMessage(error.message || "Could not generate TOTP secret");
        setMessage(error.message || "Could not generate TOTP secret");
      }
    } finally {
      setTotpLoading(false);
    }
  };

  const handleEnableTotp = async () => {
    if (!totpSetupCode) {
      setSecurityStatusMessage("Enter the current 6-digit code from Google Authenticator.");
      setMessage("Enter the current TOTP code to enable 2FA");
      return;
    }

    setTotpLoading(true);
    try {
      const result = await enableTotp({ code: totpSetupCode.trim() });
      const meResult = await fetchMe();
      setUser(meResult.data);
      setTotpSetupData(null);
      setTotpQrCode("");
      setTotpSetupCode("");
      setSecurityStatusMessage("TOTP has been enabled successfully for this account.");
      setMessage("Google Authenticator TOTP enabled successfully");
    } catch (error) {
      if (!handleAuthError(error)) {
        setSecurityStatusMessage(error.message || "Could not enable TOTP");
        setMessage(error.message || "Could not enable TOTP");
      }
    } finally {
      setTotpLoading(false);
    }
  };

  const handleDisableTotp = async () => {
    if (!totpDisableCode) {
      setSecurityStatusMessage("Enter your current TOTP code to disable 2FA.");
      setMessage("Enter your current TOTP code to disable 2FA");
      return;
    }

    setTotpLoading(true);
    try {
      const result = await disableTotp({ code: totpDisableCode.trim() });
      const meResult = await fetchMe();
      setUser(meResult.data);
      setTotpDisableCode("");
      setSecurityStatusMessage("TOTP has been disabled successfully for this account.");
      setMessage("Google Authenticator TOTP disabled successfully");
    } catch (error) {
      if (!handleAuthError(error)) {
        setSecurityStatusMessage(error.message || "Could not disable TOTP");
        setMessage(error.message || "Could not disable TOTP");
      }
    } finally {
      setTotpLoading(false);
    }
  };

  const handleProfileFieldChange = (field, value) => {
    setProfileForm((prev) => ({ ...prev, [field]: value }));
  };

  const handlePasswordFieldChange = (field, value) => {
    setPasswordForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSaveProfile = async () => {
    setProfileLoading(true);
    try {
      const result = await updateProfileAuth(profileForm);
      hasValidatedSessionRef.current = false;
      setSession(result);
      setUser(result.data);
      setMessage(result.message || "Profile updated successfully");
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Could not update profile");
      }
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChangePassword = async () => {
    setPasswordLoading(true);
    try {
      const result = await changePasswordAuth(passwordForm);
      hasValidatedSessionRef.current = false;
      setSession(result);
      setUser(result.data);
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setMessage(result.message || "Password changed successfully");
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Could not change password");
      }
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      await exportSuppliers(query, exportFormat, token);
      setMessage(`Exported suppliers as ${exportFormat.toUpperCase()}`);
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Export failed");
      }
    }
  };

  const handlePreviewImport = async () => {
    if (!importFile) {
      setMessage("Please choose an Excel file first");
      return;
    }

    setPreviewLoading(true);
    try {
      const result = await previewImportSuppliers(importFile, token);
      setImportPreview(result);
      setImportErrors([]);
      setMessage("Import preview completed");
    } catch (error) {
      if (!handleAuthError(error)) {
        setImportPreview(null);
        setMessage(error.message || "Could not preview import");
      }
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleImport = async () => {
    if (!importFile) {
      setMessage("Please choose an Excel file first");
      return;
    }

    try {
      const result = await importSuppliers(importFile, token);
      setImportErrors(result.errors || []);
      setMessage(
        `Import done: created ${result.createdCount}, updated ${result.updatedCount || 0}, errors ${result.errors.length}`,
      );
      clearSelectedImportFile();
      loadSuppliers();
      loadStats();
    } catch (error) {
      if (!handleAuthError(error)) {
        setImportErrors([]);
        setMessage(error.message || "Import failed");
      }
    }
  };

  const handleImportFileChange = (event) => {
    const file = event.target.files?.[0] || null;
    setImportFile(file);
    setImportErrors([]);
    setImportPreview(null);
    setMessage(file ? `Selected file: ${file.name}` : "");
  };

  const clearImportFile = () => {
    resetImportState();
    setMessage("");
  };

  const handleChangeUserRole = async (userId, newRole) => {
    try {
      await updateUserRole(userId, newRole, token);
      setMessage(`Updated role to ${newRole}`);
      loadUsers();
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Could not update user role");
      }
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm("Delete this user?")) {
      return;
    }

    try {
      await deleteUser(userId, token);
      setMessage("User deleted successfully");
      loadUsers();
    } catch (error) {
      if (!handleAuthError(error)) {
        setMessage(error.message || "Could not delete user");
      }
    }
  };

  const handleLogin = async (credentials) => {
    try {
      const result = await loginAuth(credentials);
      if (result.mfaRequired) {
        setMessage(result.debugMessage || result.message || "MFA code sent");
        return result;
      }
      hasValidatedSessionRef.current = false;
      setSession(result);
      setUser(result.data);
      setMessage("");
      return { success: true };
    } catch (error) {
      setMessage(error.message || "Login failed");
      throw error;
    }
  };

  const handleVerifyMfa = async ({ mfaToken, code }) => {
    try {
      const result = await verifyMfaAuth({ mfaToken, code });
      hasValidatedSessionRef.current = false;
      setSession(result);
      setUser(result.data);
      setMessage("MFA verification successful");
      return { success: true };
    } catch (error) {
      setMessage(error.message || "MFA verification failed");
      throw error;
    }
  };

  const handleRegister = async (credentials) => {
    try {
      const result = await registerAuth(credentials);
      hasValidatedSessionRef.current = false;
      setSession(result);
      setUser(result.data);
      setMessage("Registered and signed in successfully");
    } catch (error) {
      setMessage(error.message || "Register failed");
    }
  };

  const handleForgotPassword = async ({ email }) => {
    try {
      const result = await forgotPasswordAuth({ email });
      setMessage(result.message || "Reset code sent");
      return true;
    } catch (error) {
      setMessage(error.message || "Could not send reset code");
      return false;
    }
  };

  const handleResetPassword = async ({ email, code, newPassword }) => {
    try {
      const result = await resetPasswordAuth({ email, code, newPassword });
      hasValidatedSessionRef.current = false;
      setSession(result);
      setUser(result.data);
      setMessage("Password reset successfully");
    } catch (error) {
      setMessage(error.message || "Could not reset password");
    }
  };

  const handleLogout = async () => {
    try {
      await logoutAuth({ refreshToken: getRefreshToken() });
    } catch {
      // session cleanup still happens locally
    } finally {
      hasValidatedSessionRef.current = false;
      clearSession();
      setUser(null);
      setSuppliers([]);
      setUsers([]);
      setMessage("");
    }
  };

  const updateQuery = (changes) => {
    setQuery((prev) => ({ ...prev, ...changes, page: 1 }));
  };

  const resetAdvancedFilters = () => {
    setQuery((prev) => ({
      ...prev,
      city: "",
      district: "",
      contactPerson: "",
      taxCode: "",
      createdFrom: "",
      createdTo: "",
      page: 1,
    }));
  };

  const downloadTemplate = () => {
    const headers = [
      "supplierCode",
      "name",
      "contactPerson",
      "phone",
      "email",
      "street",
      "district",
      "city",
      "taxCode",
      "status",
    ];
    const csvContent = headers.join(",") + "\n";
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "supplier-template.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!user) {
    return (
      <LoginPage
        onLogin={handleLogin}
        onVerifyMfa={handleVerifyMfa}
        onRegister={handleRegister}
        onForgotPassword={handleForgotPassword}
        onResetPassword={handleResetPassword}
        errorMessage={message}
      />
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">Supplier management</p>
          <h1>
            {currentView === "users"
              ? "User Management"
              : currentView === "profile"
                ? "My Profile"
                : "Suppliers Dashboard"}
          </h1>
          <p className="subtitle">
            Signed in as <strong>{user.displayName}</strong> ({user.role})
          </p>
        </div>
        <div className="header-actions">
          {currentView === "dashboard" && canManageSuppliers && (
            <>
              <button className="btn btn-secondary" onClick={() => openForm()}>
                Add supplier
              </button>
            </>
          )}
          {isAdmin && (
            <>
              <button
                className={`btn btn-outline ${currentView === "users" ? "active" : ""}`}
                onClick={() => setCurrentView("users")}
              >
                Manage users
              </button>
            </>
          )}
          <button
            className={`btn btn-outline ${currentView === "profile" ? "active" : ""}`}
            onClick={() => setCurrentView("profile")}
          >
            My profile
          </button>
          <button className="btn btn-outline" onClick={openSecurityModal}>
            Security
          </button>
          <button className="btn btn-ghost" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </header>

      {currentView === "dashboard" && (
        <>
      <section className="status-grid">
        <article className="status-card">
          <span className="status-label">Total</span>
          <strong>{stats.total}</strong>
        </article>
        <article className="status-card">
          <span className="status-label">Active</span>
          <strong>{stats.active}</strong>
        </article>
        <article className="status-card inactive-card">
          <span className="status-label">Inactive</span>
          <strong>{stats.inactive}</strong>
        </article>
      </section>

      <section className="chart-grid">
        <article className="panel chart-card">
          <div className="chart-card-header">
            <div>
              <p className="panel-title">Status breakdown</p>
              <p className="panel-subtitle">Overview of supplier activity.</p>
            </div>
          </div>
          <MiniDonutChart data={stats.statusBreakdown} />
        </article>

        <article className="panel chart-card">
          <div className="chart-card-header">
            <div>
              <p className="panel-title">Top cities</p>
              <p className="panel-subtitle">Most active supplier locations.</p>
            </div>
          </div>
          <BarChart data={stats.cityDistribution} />
        </article>

        <article className="panel chart-card chart-card-wide">
          <div className="chart-card-header">
            <div>
              <p className="panel-title">6 month trend</p>
              <p className="panel-subtitle">New suppliers created recently.</p>
            </div>
          </div>
          <ColumnChart data={stats.monthlyTrend} />
        </article>
      </section>

      <section className="panel panel-search">
        <div className="search-row">
          <div className="search-group">
            <label>
              Search
              <input
                type="search"
                value={query.search}
                onChange={(e) => updateQuery({ search: e.target.value })}
                placeholder="Name, code, email, phone..."
              />
            </label>
            <label>
              Status
              <select
                value={query.status}
                onChange={(e) => updateQuery({ status: e.target.value })}
              >
                <option value="">All</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>
            <label>
              Sort
              <select
                value={query.sort}
                onChange={(e) => updateQuery({ sort: e.target.value })}
              >
                <option value="-createdAt">Newest</option>
                <option value="createdAt">Oldest</option>
                <option value="supplierCode">Code A-Z</option>
                <option value="-supplierCode">Code Z-A</option>
                <option value="name">Name A-Z</option>
                <option value="-name">Name Z-A</option>
              </select>
            </label>
          </div>

          <div className="header-actions">
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value)}
            >
              <option value="xlsx">Export XLSX</option>
              <option value="csv">Export CSV</option>
            </select>
            <button className="btn btn-secondary" onClick={handleExport}>
              Export
            </button>
          </div>
        </div>

        <div className="advanced-filters">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setShowAdvancedFilters((prev) => !prev)}
          >
            {showAdvancedFilters ? "Hide advanced filters" : "Show advanced filters"}
          </button>
          {showAdvancedFilters && (
            <>
              <div className="search-group advanced-search-group">
                <label>
                  City
                  <input
                    value={query.city}
                    onChange={(e) => updateQuery({ city: e.target.value })}
                    placeholder="Ho Chi Minh, Ha Noi..."
                  />
                </label>
                <label>
                  District
                  <input
                    value={query.district}
                    onChange={(e) => updateQuery({ district: e.target.value })}
                    placeholder="District / county"
                  />
                </label>
                <label>
                  Contact person
                  <input
                    value={query.contactPerson}
                    onChange={(e) =>
                      updateQuery({ contactPerson: e.target.value })
                    }
                    placeholder="Contact name"
                  />
                </label>
                <label>
                  Tax code
                  <input
                    value={query.taxCode}
                    onChange={(e) => updateQuery({ taxCode: e.target.value })}
                    placeholder="Tax code"
                  />
                </label>
                <label>
                  Created from
                  <input
                    type="date"
                    value={query.createdFrom}
                    onChange={(e) =>
                      updateQuery({ createdFrom: e.target.value })
                    }
                  />
                </label>
                <label>
                  Created to
                  <input
                    type="date"
                    value={query.createdTo}
                    onChange={(e) => updateQuery({ createdTo: e.target.value })}
                  />
                </label>
              </div>
              <div className="filter-actions">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={resetAdvancedFilters}
                >
                  Reset advanced filters
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      {canManageSuppliers && (
        <section className="panel panel-import">
          <div className="import-panel">
            <div className="import-header">
              <div>
                <p className="import-title">Import suppliers</p>
                <p className="import-subtitle">
                  Preview the file before saving changes to the database.
                </p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={downloadTemplate}>
                Download template
              </button>
            </div>

            <div className="import-help">
              <strong>Required columns:</strong>
              <span>
                supplierCode, name, phone, email, city
              </span>
            </div>

            <div className="import-actions">
              <label className="file-input-label" htmlFor="supplier-import-file">
                <input
                  id="supplier-import-file"
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleImportFileChange}
                />
                <span className="file-input-text">
                  {importFile
                    ? `Selected: ${importFile.name}`
                    : "Choose Excel file (.xlsx, .xls)"}
                </span>
                <span className="file-input-action">
                  {importFile ? "Change file" : "Choose file"}
                </span>
              </label>
              <div className="import-button-group">
                {importFile && (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={clearImportFile}
                  >
                    Clear
                  </button>
                )}
                <button
                  className="btn btn-outline"
                  onClick={handlePreviewImport}
                  disabled={previewLoading}
                >
                  {previewLoading ? "Previewing..." : "Preview import"}
                </button>
                <button className="btn btn-secondary" onClick={handleImport}>
                  Import data
                </button>
              </div>
            </div>
            <p className="import-note">
              Duplicate supplier codes will update existing records.
            </p>
            {importErrors.length > 0 && (
              <div className="import-error-box">
                <strong>Import errors:</strong>
                <ul className="import-error-list">
                  {importErrors.slice(0, 5).map((error, index) => (
                    <li key={`${error.message}-${index}`}>{error.message}</li>
                  ))}
                </ul>
                {importErrors.length > 5 && (
                  <p className="import-error-more">
                    And {importErrors.length - 5} more error rows.
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      <ImportPreview preview={importPreview} />
        </>
      )}

      {isAdmin && currentView === "users" && (
        <section className="panel panel-users">
          <div className="panel-header">
            <div>
              <p className="panel-title">User management</p>
              <p className="panel-subtitle">
                Promote users and remove inactive accounts.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setCurrentView("dashboard")}
            >
              Back to dashboard
            </button>
          </div>

          <div className="table-card">
            <table>
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Display name</th>
                  <th>Role</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {usersLoading ? (
                  <tr>
                    <td colSpan="4">Loading users...</td>
                  </tr>
                ) : !users.length ? (
                  <tr>
                    <td colSpan="4">No users found.</td>
                  </tr>
                ) : (
                  users.map((item) => (
                    <tr key={item._id || item.id}>
                      <td>{item.email}</td>
                      <td>{item.displayName}</td>
                      <td>{item.role}</td>
                      <td className="actions-cell">
                        {item.email !== user.email ? (
                          <>
                            <select
                              value={item.role}
                              onChange={(e) =>
                                handleChangeUserRole(item._id || item.id, e.target.value)
                              }
                            >
                              <option value="admin">admin</option>
                              <option value="editor">editor</option>
                              <option value="viewer">viewer</option>
                            </select>
                            <button
                              type="button"
                              className="btn btn-danger"
                              onClick={() =>
                                handleDeleteUser(item._id || item.id)
                              }
                            >
                              Delete user
                            </button>
                          </>
                        ) : (
                          <span className="text-muted">Current account</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {currentView === "profile" && (
        <ProfileView
          user={user}
          profileForm={profileForm}
          passwordForm={passwordForm}
          profileLoading={profileLoading}
          passwordLoading={passwordLoading}
          onProfileChange={handleProfileFieldChange}
          onPasswordChange={handlePasswordFieldChange}
          onSaveProfile={handleSaveProfile}
          onChangePassword={handleChangePassword}
          onBack={() => setCurrentView("dashboard")}
        />
      )}

      {message && <div className="toast-message">{message}</div>}

      {currentView === "dashboard" && (
        <>
          <SupplierTable
            suppliers={suppliers}
            loading={loading}
            onEdit={openForm}
            onDelete={handleDelete}
            onViewHistory={handleViewHistory}
            onViewContracts={handleViewContracts}
            onViewPerformance={handleViewPerformance}
            onViewMessages={handleViewMessages}
            canManageSuppliers={canManageSuppliers}
          />

          <footer className="pagination-footer">
            <span>
              Page {pagination.page}/{Math.max(1, pagination.pages)} | Total{" "}
              {pagination.total} records
            </span>
            <div className="pagination-actions">
              <button
                className="btn btn-ghost"
                disabled={pagination.page <= 1}
                onClick={() =>
                  setQuery((prev) => ({ ...prev, page: prev.page - 1 }))
                }
              >
                Prev
              </button>
              <button
                className="btn btn-ghost"
                disabled={pagination.page >= pagination.pages}
                onClick={() =>
                  setQuery((prev) => ({ ...prev, page: prev.page + 1 }))
                }
              >
                Next
              </button>
            </div>
          </footer>
        </>
      )}

      {dialogOpen && (
        <div className="modal-overlay" onClick={closeForm}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selectedSupplier?._id ? "Edit supplier" : "Add supplier"}</h2>
              <button className="close-button" onClick={closeForm}>
                &times;
              </button>
            </div>
            <SupplierForm
              initialData={selectedSupplier}
              onSubmit={handleSave}
              onCancel={closeForm}
            />
          </div>
        </div>
      )}

      {historyModalOpen && (
        <HistoryModal
          data={historyData}
          loading={historyLoading}
          onClose={closeHistoryModal}
        />
      )}

      {contractModalOpen && (
        <ContractModal
          supplier={selectedSupplier}
          contracts={contracts}
          loading={loadingContracts}
          onSave={handleSaveContract}
          onDelete={handleDeleteContract}
          onClose={() => { setContractModalOpen(false); setSelectedContract(null); }}
        />
      )}

      {performanceModalOpen && (
        <PerformanceModal
          supplier={selectedSupplier}
          performance={performance}
          loading={loadingPerformance}
          onSave={handleSavePerformance}
          onDelete={handleDeletePerformance}
          onClose={() => { setPerformanceModalOpen(false); setSelectedPerformance(null); }}
        />
      )}

      {messageModalOpen && (
        <MessageModal
          supplier={selectedSupplier}
          messages={messages}
          loading={loadingMessages}
          onSend={handleSendMessage}
          onMarkRead={handleMarkMessageRead}
          onClose={() => setMessageModalOpen(false)}
        />
      )}

      {securityModalOpen && (
        <SecurityModal
          user={user}
          loading={totpLoading}
          setupData={totpSetupData}
          qrCodeDataUrl={totpQrCode}
          statusMessage={securityStatusMessage}
          setupCode={totpSetupCode}
          disableCode={totpDisableCode}
          onSetupCodeChange={setTotpSetupCode}
          onDisableCodeChange={setTotpDisableCode}
          onStartSetup={handleStartTotpSetup}
          onEnableTotp={handleEnableTotp}
          onDisableTotp={handleDisableTotp}
          onClose={closeSecurityModal}
        />
      )}
    </div>
  );
}

export default App;
