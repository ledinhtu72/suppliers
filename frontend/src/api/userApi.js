import { request } from "./client";

const fetchUsers = async () => request("/users");

const updateUserRole = async (id, role) =>
  request(`/users/${id}/role`, {
    method: "PUT",
    contentType: "application/json",
    body: JSON.stringify({ role }),
  });

const deleteUser = async (id) =>
  request(`/users/${id}`, {
    method: "DELETE",
  });

export { fetchUsers, updateUserRole, deleteUser };
