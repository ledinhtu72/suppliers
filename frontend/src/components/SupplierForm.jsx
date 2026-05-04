import { useEffect, useState } from "react";

const initialTemplate = {
  supplierCode: "",
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  taxCode: "",
  address: { street: "", district: "", city: "" },
  status: "active",
};

function SupplierForm({ initialData, onSubmit, onCancel }) {
  const [formState, setFormState] = useState(initialTemplate);

  useEffect(() => {
    if (initialData && initialData._id) {
      setFormState({
        ...initialData,
        address: {
          street: initialData.address?.street || "",
          district: initialData.address?.district || "",
          city: initialData.address?.city || "",
        },
      });
    } else {
      setFormState(initialTemplate);
    }
  }, [initialData]);

  const handleChange = (field, value) => {
    if (field.startsWith("address.")) {
      const key = field.split(".")[1];
      setFormState((prev) => ({
        ...prev,
        address: { ...prev.address, [key]: value },
      }));
      return;
    }
    setFormState((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit(formState);
  };

  return (
    <form className="supplier-form" onSubmit={handleSubmit}>
      <div className="form-grid">
        <label>
          Mã NCC <span className="required">*</span>
          <input
            required
            value={formState.supplierCode}
            onChange={(e) => handleChange("supplierCode", e.target.value)}
          />
        </label>
        <label>
          Tên <span className="required">*</span>
          <input
            required
            value={formState.name}
            onChange={(e) => handleChange("name", e.target.value)}
          />
        </label>
        <label>
          Người liên hệ
          <input
            value={formState.contactPerson}
            onChange={(e) => handleChange("contactPerson", e.target.value)}
          />
        </label>
        <label>
          Điện thoại <span className="required">*</span>
          <input
            required
            value={formState.phone}
            onChange={(e) => handleChange("phone", e.target.value)}
          />
        </label>
        <label>
          Email <span className="required">*</span>
          <input
            required
            type="email"
            value={formState.email}
            onChange={(e) => handleChange("email", e.target.value)}
          />
        </label>
        <label>
          Mã số thuế
          <input
            value={formState.taxCode}
            onChange={(e) => handleChange("taxCode", e.target.value)}
          />
        </label>
        <label>
          Địa chỉ
          <input
            value={formState.address.street}
            onChange={(e) => handleChange("address.street", e.target.value)}
            placeholder="Đường, số nhà"
          />
        </label>
        <label>
          Quận/Huyện
          <input
            value={formState.address.district}
            onChange={(e) => handleChange("address.district", e.target.value)}
          />
        </label>
        <label>
          Thành phố <span className="required">*</span>
          <input
            required
            value={formState.address.city}
            onChange={(e) => handleChange("address.city", e.target.value)}
          />
        </label>
        <label>
          Trạng thái
          <select
            value={formState.status}
            onChange={(e) => handleChange("status", e.target.value)}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
      </div>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary">
          Lưu
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Hủy
        </button>
      </div>
    </form>
  );
}

export default SupplierForm;
