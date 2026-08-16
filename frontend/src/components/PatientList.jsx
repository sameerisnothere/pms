function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString();
}

export default function PatientList({ patients, canEdit, canDelete, onEdit, onDelete }) {
  if (patients.length === 0) {
    return <p className="muted">No patients found.</p>;
  }

  const showActions = canEdit || canDelete;

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>MRN</th>
            <th>Name</th>
            <th>CNIC</th>
            <th>DOB</th>
            <th>Gender</th>
            <th>Phone</th>
            <th>City</th>
            {showActions && <th></th>}
          </tr>
        </thead>
        <tbody>
          {patients.map((p) => (
            <tr key={p.id}>
              <td>{p.mrn || "—"}</td>
              <td>
                {p.first_name} {p.last_name}
              </td>
              <td>{p.cnic || "—"}</td>
              <td>{formatDate(p.date_of_birth)}</td>
              <td>{p.gender || "—"}</td>
              <td>{p.phone || "—"}</td>
              <td>{p.city || "—"}</td>
              {showActions && (
                <td className="actions">
                  {canEdit && (
                    <button className="btn btn-sm" onClick={() => onEdit(p)}>
                      Edit
                    </button>
                  )}
                  {canDelete && (
                    <button className="btn btn-sm btn-danger" onClick={() => onDelete(p.id)}>
                      Delete
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
