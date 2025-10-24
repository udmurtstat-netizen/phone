// js/app.js - ИСПРАВЛЕННАЯ ВЕРСИЯ
let currentUser = null;
let departments = [];
let contacts = [];
let currentDepartmentId = 'all';

// Инициализация приложения
document.addEventListener('DOMContentLoaded', function() {
    initApp();
    setupEventListeners();
});

function initApp() {
    auth.onAuthStateChanged(user => {
        currentUser = user;
        updateUI();
        loadDepartments();
    });
}

function setupEventListeners() {
    // Кнопки открытия модальных окон
    document.getElementById('btnAdmin').addEventListener('click', () => {
        showModal('adminModal');
    });

    document.getElementById('addContactBtn').addEventListener('click', () => {
        resetContactForm();
        showModal('contactModal');
    });

    document.getElementById('addDepartmentBtn').addEventListener('click', () => {
        resetDepartmentForm();
        showModal('departmentModal');
    });

    document.getElementById('editDepartmentBtn').addEventListener('click', () => {
        if (currentDepartmentId !== 'all') {
            editDepartment(currentDepartmentId);
        }
    });

    // Формы
    document.getElementById('contactForm').addEventListener('submit', saveContact);
    document.getElementById('departmentForm').addEventListener('submit', saveDepartment);
    document.getElementById('adminLoginForm').addEventListener('submit', adminLogin);

    // Поиск и фильтрация
    document.getElementById('searchInput').addEventListener('input', handleSearch);
    document.getElementById('departmentSelect').addEventListener('change', function() {
        currentDepartmentId = this.value;
        loadContacts();
    });

    // Кнопка удаления отдела
    document.getElementById('deleteDepartmentBtn').addEventListener('click', deleteDepartment);

    // Закрытие модальных окон
    window.addEventListener('click', function(event) {
        if (event.target.classList.contains('modal')) {
            closeModal(event.target.id);
        }
    });
}

function updateUI() {
    const isAdmin = currentUser !== null;
    
    // Добавляем/убираем класс admin-mode у body
    if (isAdmin) {
        document.body.classList.add('admin-mode');
        document.body.classList.remove('readonly-mode');
    } else {
        document.body.classList.remove('admin-mode');
        document.body.classList.add('readonly-mode');
    }
    
    // Показываем/скрываем админ-панель
    document.getElementById('adminPanel').style.display = isAdmin ? 'block' : 'none';
    document.getElementById('adminAuth').style.display = isAdmin ? 'none' : 'block';
    
    // Показываем/скрываем кнопки админа
    document.getElementById('addContactBtn').style.display = isAdmin ? 'inline-block' : 'none';
    document.getElementById('addDepartmentBtn').style.display = isAdmin ? 'inline-block' : 'none';
    document.getElementById('editDepartmentBtn').style.display = isAdmin ? 'inline-block' : 'none';
    
    // Показываем/скрываем столбец "Действия" в заголовке таблицы
    document.getElementById('actionsColumnHeader').style.display = isAdmin ? 'table-cell' : 'none';
    
    // Обновляем email администратора
    if (isAdmin) {
        document.getElementById('adminEmail').textContent = currentUser.email;
    }
    
    // Перерисовываем таблицу чтобы обновить столбцы действий
    displayContacts();
}

// Загрузка отделов - ИСПРАВЛЕННАЯ ВЕРСИЯ
async function loadDepartments() {
    try {
        showLoading('contacts');
        
        // Простой запрос без сложной сортировки
        const snapshot = await db.collection('departments').get();
            
        departments = [];
        snapshot.forEach(doc => {
            departments.push({
                id: doc.id,
                ...doc.data()
            });
        });

        // Сортируем на клиенте
        departments.sort((a, b) => {
            const orderA = a.sort_order || 0;
            const orderB = b.sort_order || 0;
            
            if (orderA !== orderB) {
                return orderA - orderB;
            }
            return (a.name || '').localeCompare(b.name || '');
        });

        updateDepartmentSelect();
        loadContacts();
    } catch (error) {
        showError('Ошибка при загрузке отделов: ' + error.message);
    }
}

function updateDepartmentSelect() {
    const select = document.getElementById('departmentSelect');
    const modalSelect = document.getElementById('departmentModalSelect');
    
    // Очищаем options, кроме первого
    while (select.children.length > 1) select.removeChild(select.lastChild);
    while (modalSelect.children.length > 1) modalSelect.removeChild(modalSelect.lastChild);
    
    departments.forEach(dept => {
        const option = document.createElement('option');
        option.value = dept.id;
        option.textContent = dept.name;
        select.appendChild(option.cloneNode(true));
        modalSelect.appendChild(option);
    });
}

// Загрузка контактов - ИСПРАВЛЕННАЯ ВЕРСИЯ
async function loadContacts() {
    try {
        showLoading('contacts');
        
        let query = db.collection('contacts');
        
        if (currentDepartmentId !== 'all') {
            query = query.where('department_id', '==', currentDepartmentId);
        }
        
        // Простой запрос без сложной сортировки
        const snapshot = await query.get();
            
        contacts = [];
        snapshot.forEach(doc => {
            contacts.push({
                id: doc.id,
                ...doc.data()
            });
        });

        // Сортируем на клиенте
        contacts.sort((a, b) => {
            const orderA = a.sort_order || 0;
            const orderB = b.sort_order || 0;
            
            if (orderA !== orderB) {
                return orderA - orderB;
            }
            
            const dolzhnostA = a.dolzhnost || '';
            const dolzhnostB = b.dolzhnost || '';
            if (dolzhnostA !== dolzhnostB) {
                return dolzhnostA.localeCompare(dolzhnostB);
            }
            
            return (a.name || '').localeCompare(b.name || '');
        });

        displayContacts();
        updateDepartmentInfo();
        hideLoading();
    } catch (error) {
        showError('Ошибка при загрузке контактов: ' + error.message);
    }
}

function displayContacts() {
    const tbody = document.getElementById('contactsTableBody');
    tbody.innerHTML = '';
    
    const isAdmin = currentUser !== null;
    const columnsCount = isAdmin ? 8 : 7;
    
    if (contacts.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td colspan="${columnsCount}" style="text-align: center;">Контакты не найдены</td>`;
        tbody.appendChild(tr);
        return;
    }
    
    // Группировка по отделам (только для "все отделы")
    if (currentDepartmentId === 'all') {
        const grouped = groupContactsByDepartment();
        displayGroupedContacts(grouped, tbody);
    } else {
        displayFlatContacts(contacts, tbody);
    }
}

function groupContactsByDepartment() {
    const grouped = {};
    contacts.forEach(contact => {
        const deptName = contact.department_name || 'Без отдела';
        if (!grouped[deptName]) grouped[deptName] = [];
        grouped[deptName].push(contact);
    });
    return grouped;
}

function displayGroupedContacts(grouped, tbody) {
    Object.keys(grouped).forEach(deptName => {
        // Заголовок отдела
        const headerTr = document.createElement('tr');
        headerTr.className = 'department-header';
        headerTr.innerHTML = `
            <td colspan="8" style="background: #34495e; color: white; font-weight: bold; font-size: 1.1em; padding: 15px;">
                📂 ${escapeHtml(deptName)} 
                <span style="float: right;">${grouped[deptName].length} контактов</span>
            </td>
        `;
        tbody.appendChild(headerTr);
        
        // Контакты отдела
        grouped[deptName].forEach(contact => {
            tbody.appendChild(createContactRow(contact));
        });
    });
}

function displayFlatContacts(contacts, tbody) {
    contacts.forEach(contact => {
        tbody.appendChild(createContactRow(contact));
    });
}

function createContactRow(contact) {
    const tr = document.createElement('tr');
    const isAdmin = currentUser !== null;
    
    // Определяем количество колонок в зависимости от режима
    const columnsCount = isAdmin ? 8 : 7;
    
    tr.innerHTML = `
        <td>${escapeHtml(contact.dolzhnost)}</td>
        <td><strong>${escapeHtml(contact.name)}</strong></td>
        <td>${escapeHtml(contact.phone)}</td>
        <td>${escapeHtml(contact.inPhone)}</td>
        <td>${escapeHtml(contact.room || '')}</td>
        <td>${escapeHtml(contact.floor || '')}</td>
        <td>${escapeHtml(contact.department_name || '')}</td>
        ${isAdmin ? `
            <td class="actions">
                <button class="btn-edit" onclick="editContact('${contact.id}')">✏️</button>
                <button class="btn-delete" onclick="deleteContact('${contact.id}')">🗑️</button>
            </td>
        ` : ''}
    `;
    
    return tr;
}

// Поиск контактов
async function handleSearch() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase().trim();
    
    if (!searchTerm) {
        loadContacts();
        return;
    }
    
    try {
        const snapshot = await db.collection('contacts').get();
        const allContacts = [];
        
        snapshot.forEach(doc => {
            allContacts.push({ id: doc.id, ...doc.data() });
        });
        
        contacts = allContacts.filter(contact => {
            const searchFields = [
                contact.dolzhnost,
                contact.name, 
                contact.phone,
                contact.inPhone
            ].join(' ').toLowerCase();
            
            return searchFields.includes(searchTerm);
        });
        
        displayContacts();
    } catch (error) {
        showError('Ошибка при поиске контактов: ' + error.message);
    }
}

// Аутентификация
async function adminLogin(event) {
    event.preventDefault();
    
    const email = document.getElementById('adminEmailInput').value;
    const password = document.getElementById('adminPasswordInput').value;
    const errorDiv = document.getElementById('adminLoginError');
    
    try {
        await auth.signInWithEmailAndPassword(email, password);
        closeModal('adminModal');
        errorDiv.style.display = 'none';
        document.getElementById('adminLoginForm').reset();
    } catch (error) {
        errorDiv.textContent = 'Неверные учетные данные';
        errorDiv.style.display = 'block';
    }
}

function adminLogout() {
    auth.signOut();
}

// Работа с контактами
function resetContactForm() {
    document.getElementById('contactForm').reset();
    document.getElementById('contactId').value = '';
    document.getElementById('sort_order').value = '0';
    document.getElementById('modalContactTitle').textContent = 'Добавить контакт';
}

async function editContact(contactId) {
    try {
        const doc = await db.collection('contacts').doc(contactId).get();
        if (doc.exists) {
            const contact = doc.data();
            
            document.getElementById('contactId').value = contactId;
            document.getElementById('dolzhnost').value = contact.dolzhnost;
            document.getElementById('name').value = contact.name;
            document.getElementById('phone').value = contact.phone;
            document.getElementById('inPhone').value = contact.inPhone;
            document.getElementById('room').value = contact.room || '';
            document.getElementById('floor').value = contact.floor || '';
            document.getElementById('departmentModalSelect').value = contact.department_id;
            document.getElementById('sort_order').value = contact.sort_order || 0;
            
            document.getElementById('modalContactTitle').textContent = '✏️ Редактировать контакт';
            showModal('contactModal');
        }
    } catch (error) {
        showError('Ошибка при загрузке контакта: ' + error.message);
    }
}

async function saveContact(event) {
    event.preventDefault();
    
    const contactData = {
        dolzhnost: document.getElementById('dolzhnost').value.trim(),
        name: document.getElementById('name').value.trim(),
        phone: document.getElementById('phone').value.trim(),
        inPhone: document.getElementById('inPhone').value.trim(),
        room: document.getElementById('room').value.trim(),
        floor: document.getElementById('floor').value.trim(),
        department_id: document.getElementById('departmentModalSelect').value,
        sort_order: parseInt(document.getElementById('sort_order').value) || 0,
        department_name: departments.find(d => d.id === document.getElementById('departmentModalSelect').value)?.name || ''
    };
    
    // Валидация
    if (!contactData.dolzhnost || !contactData.name || !contactData.phone || !contactData.inPhone || !contactData.department_id) {
        alert('Все обязательные поля должны быть заполнены');
        return;
    }
    
    try {
        const contactId = document.getElementById('contactId').value;
        
        if (contactId) {
            await db.collection('contacts').doc(contactId).update(contactData);
        } else {
            await db.collection('contacts').add(contactData);
        }
        
        closeModal('contactModal');
        loadContacts();
    } catch (error) {
        showError('Ошибка при сохранении контакта: ' + error.message);
    }
}

async function deleteContact(contactId) {
    if (confirm('Вы уверены, что хотите удалить этот контакт?')) {
        try {
            await db.collection('contacts').doc(contactId).delete();
            loadContacts();
        } catch (error) {
            showError('Ошибка при удалении контакта: ' + error.message);
        }
    }
}

// Работа с отделами
function resetDepartmentForm() {
    document.getElementById('departmentForm').reset();
    document.getElementById('departmentId').value = '';
    document.getElementById('dept_sort_order').value = '0';
    document.getElementById('modalDepartmentTitle').textContent = 'Добавить отдел';
    document.getElementById('deleteDepartmentBtn').style.display = 'none';
}

async function editDepartment(departmentId) {
    try {
        const doc = await db.collection('departments').doc(departmentId).get();
        if (doc.exists) {
            const department = doc.data();
            
            document.getElementById('departmentId').value = departmentId;
            document.getElementById('departmentName').value = department.name;
            document.getElementById('dept_sort_order').value = department.sort_order || 0;
            
            document.getElementById('modalDepartmentTitle').textContent = '✏️ Редактировать отдел';
            document.getElementById('deleteDepartmentBtn').style.display = 'block';
            showModal('departmentModal');
        }
    } catch (error) {
        showError('Ошибка при загрузке отдела: ' + error.message);
    }
}

async function saveDepartment(event) {
    event.preventDefault();
    
    const departmentData = {
        name: document.getElementById('departmentName').value.trim(),
        sort_order: parseInt(document.getElementById('dept_sort_order').value) || 0
    };
    
    if (!departmentData.name) {
        alert('Название отдела не может быть пустым');
        return;
    }
    
    try {
        const departmentId = document.getElementById('departmentId').value;
        
        if (departmentId) {
            await db.collection('departments').doc(departmentId).update(departmentData);
            
            // Обновляем department_name во всех контактах этого отдела
            const contactsSnapshot = await db.collection('contacts')
                .where('department_id', '==', departmentId)
                .get();
                
            const batch = db.batch();
            contactsSnapshot.forEach(doc => {
                batch.update(doc.ref, { department_name: departmentData.name });
            });
            await batch.commit();
            
        } else {
            await db.collection('departments').add(departmentData);
        }
        
        closeModal('departmentModal');
        loadDepartments();
    } catch (error) {
        showError('Ошибка при сохранении отдела: ' + error.message);
    }
}

async function deleteDepartment() {
    const departmentId = document.getElementById('departmentId').value;
    
    if (!departmentId) return;
    
    // Проверяем есть ли контакты в отделе
    const contactsSnapshot = await db.collection('contacts')
        .where('department_id', '==', departmentId)
        .get();
        
    if (!contactsSnapshot.empty) {
        alert('В этом отделе есть контакты. Сначала переместите или удалите их.');
        return;
    }
    
    if (confirm('ВНИМАНИЕ! Вы уверены, что хотите удалить этот отдел? Это действие нельзя отменить.')) {
        try {
            await db.collection('departments').doc(departmentId).delete();
            closeModal('departmentModal');
            loadDepartments();
            currentDepartmentId = 'all';
            document.getElementById('departmentSelect').value = 'all';
        } catch (error) {
            showError('Ошибка при удалении отдела: ' + error.message);
        }
    }
}

// Вспомогательные функции
function showModal(modalId) {
    document.getElementById(modalId).style.display = 'flex';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

function updateDepartmentInfo() {
    const deptInfo = document.getElementById('currentDepartmentInfo');
    const editBtn = document.getElementById('editDepartmentBtn');
    
    if (currentDepartmentId !== 'all') {
        const department = departments.find(d => d.id === currentDepartmentId);
        if (department) {
            const contactCount = contacts.length;
            document.getElementById('currentDepartmentName').textContent = department.name;
            document.getElementById('currentDepartmentContacts').textContent = `${contactCount} контактов`;
            deptInfo.style.display = 'block';
            editBtn.style.display = 'inline-block';
            return;
        }
    }
    
    deptInfo.style.display = 'none';
    editBtn.style.display = 'none';
}

function showLoading(type) {
    document.getElementById('loadingContacts').style.display = 'block';
    document.querySelector('table').style.display = 'none';
    document.getElementById('errorMessage').style.display = 'none';
}

function hideLoading() {
    document.getElementById('loadingContacts').style.display = 'none';
    document.querySelector('table').style.display = 'table';
}

function showError(message) {
    document.getElementById('errorMessage').textContent = message;
    document.getElementById('errorMessage').style.display = 'block';
    document.getElementById('loadingContacts').style.display = 'none';
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}