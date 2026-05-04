function SupplierTable({
  suppliers,
  loading,
  onEdit,
  onDelete,
  onViewHistory,
  onViewContracts,
  onViewPerformance,
  onViewMessages,
  canManageSuppliers,
}) {
  if (loading) {
    return <div className="empty-state">Loading suppliers...</div>;
  }

  if (!suppliers.length) {
    return (
      <div className="empty-state">No suppliers matched your filters.</div>
    );
  }

  return (
    <div className="table-card">
      <table>
        <thead>
          <tr>
            <th>Code</th>
            <th>Name</th>
            <th>Contact</th>
            <th>Phone</th>
            <th>Email</th>
            <th>City</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {suppliers.map((supplier) => (
            <tr key={supplier._id}>
              <td>{supplier.supplierCode}</td>
              <td>{supplier.name}</td>
              <td>{supplier.contactPerson || "-"}</td>
              <td>{supplier.phone}</td>
              <td>{supplier.email}</td>
              <td>{supplier.address?.city || "-"}</td>
              <td>
                <span className={`status-pill ${supplier.status}`}>
                  {supplier.status}
                </span>
              </td>
              <td className="actions-cell">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => onViewHistory(supplier)}
                >
                  History
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => onViewContracts(supplier)}
                >
                  Contracts
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => onViewPerformance(supplier)}
                >
                  Performance
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => onViewMessages(supplier)}
                >
                  Messages
                </button>
                {canManageSuppliers && (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => onEdit(supplier)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => onDelete(supplier._id)}
                    >
                      Delete
                    </button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default SupplierTable;
