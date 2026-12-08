const loadUsers = async () => {

  const response =
    await fetch('/api/users');

  const users =
    await response.json();

  const tbody =
    document.getElementById(
      'usersTableBody'
    );

  tbody.innerHTML = '';

  users.forEach(user => {

    tbody.innerHTML += `
      <tr>
        <td>${user.displayName}</td>
        <td>${user.username}</td>
        <td>${user.email}</td>
        <td>
          <span class="role-badge">
            ${user.role?.name || 'No Role'}
          </span>
        </td>

        <td>
          <div class="actions">
            <button
              class="edit-btn"
              onclick="editUser('${user._id}')">
              Edit
            </button>

            <button
              class="delete-btn"
              onclick="removeUser('${user._id}')">
              Delete
            </button>
          </div>
        </td>
      </tr>
    `;
  });

};

const editUser = async (id) => {

  const displayName =
    prompt('Enter new display name');

  if (!displayName) {
    return;
  }

  await fetch(
    `/api/users/${id}`,
    {
      method: 'PUT',
      headers: {
        'Content-Type':
          'application/json'
      },
      body: JSON.stringify({
        displayName
      })
    }
  );

  await loadUsers();

};

const removeUser = async (id) => {

  const confirmed =
    confirm(
      'Delete this user?'
    );

  if (!confirmed) {
    return;
  }

  await fetch(
    `/api/users/${id}`,
    {
      method: 'DELETE'
    }
  );

  await loadUsers();

};

document.addEventListener('DOMContentLoaded', () => {
  loadUsers();
});
