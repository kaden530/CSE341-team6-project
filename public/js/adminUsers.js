let currentPage = 1;
let totalPages = 1;

let currentSearch = '';
let currentRole = '';

const loadUsers = async (page = 1) => {

  const response = await fetch(
  `/api/users?page=${page}&limit=10&search=${encodeURIComponent(currentSearch)}&role=${encodeURIComponent(currentRole)}`);

  const data =
    await response.json();

  const users = data.users;

  currentPage = data.currentPage;
  totalPages = data.totalPages;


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

  document.getElementById('pageInfo').textContent =
  `Page ${currentPage} of ${totalPages}`;

  document.getElementById('prevPage').disabled =
    currentPage === 1;

  document.getElementById('nextPage').disabled =
    currentPage === totalPages;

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

const nextPage = () => {
  if (currentPage < totalPages) {
    loadUsers(currentPage + 1);
  }
};

const prevPage = () => {
  if (currentPage > 1) {
    loadUsers(currentPage - 1);
  }
};

const handleSearch = (event) => {
  currentSearch = event.target.value;
  loadUsers(1);
};

const handleRoleChange = (event) => {
  currentRole = event.target.value;
  loadUsers(1);
};

document.addEventListener('DOMContentLoaded', () => {

  loadUsers();

  document
    .getElementById('nextPage')
    .addEventListener('click', nextPage);

  document
    .getElementById('prevPage')
    .addEventListener('click', prevPage);

  document
    .getElementById('searchInput')
    .addEventListener('input', handleSearch);

  document
    .getElementById('roleFilter')
    .addEventListener('change', handleRoleChange);

});
