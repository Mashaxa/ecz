import { 
    auth, 
    db, 
    signOut, 
    onAuthStateChanged, 
    collection, 
    addDoc, 
    getDocs, 
    updateDoc, 
    deleteDoc, 
    doc,
    getDoc
} from '../firebase-config.js';

onAuthStateChanged(auth, (user) => {
    if (!user) {
        window.location.href = 'auth.html';
        return;
    }
    
    const userEmail = document.getElementById('userEmail');
    if (userEmail) {
        userEmail.textContent = user.email;
    }
    
    loadDashboardData();
});

window.logout = function() {
    signOut(auth).then(() => {
        sessionStorage.removeItem('currentUser');
        window.location.href = 'auth.html';
    }).catch((error) => {
        console.error('Ошибка выхода:', error);
    });
};

async function loadDashboardData() {
    try {
        await loadStats();
        await loadProducts();
        await loadEmployees();
        await loadLocationsForSelect(); // Загружаем точки для выпадающего списка
        initTabs();
        initProductForm();
        initEmployeeForms();
    } catch (error) {
        console.error('Ошибка загрузки данных:', error);
    }
}


async function loadStats() {
    try {
        const productsSnapshot = await getDocs(collection(db, 'products'));
        document.getElementById('productsCount').textContent = productsSnapshot.size;
        
        const employeesSnapshot = await getDocs(collection(db, 'employees'));
        let activeCount = 0;
        employeesSnapshot.forEach(doc => {
            const data = doc.data();
            if (data.status === 'active' || data.isActive === true) {
                activeCount++;
            }
        });
        document.getElementById('employeesCount').textContent = activeCount;
        
        const locationsSnapshot = await getDocs(collection(db, 'locations'));
        let activeLocations = 0;
        locationsSnapshot.forEach(doc => {
            const data = doc.data();
            if (data.isActive === true || data.status === 'active') {
                activeLocations++;
            }
        });
        document.getElementById('locationsCount').textContent = activeLocations;
        
        const today = new Date().toISOString().split('T')[0];
        const revenueSnapshot = await getDocs(collection(db, 'daily_revenue'));
        let totalRevenue = 0;
        revenueSnapshot.forEach(doc => {
            const data = doc.data();
            if (data.date === today) {
                totalRevenue += (data.revenue || 0);
            }
        });
        document.getElementById('revenueTotal').textContent = totalRevenue + ' ₽';
        
    } catch (error) {
        console.error('Ошибка загрузки статистики:', error);
    }
}

function initTabs() {
    const tabs = document.querySelectorAll('.section-tab');
    const sections = document.querySelectorAll('.data-section');
    
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const sectionId = this.dataset.section;
            
            tabs.forEach(t => t.classList.remove('active'));
            sections.forEach(s => s.classList.remove('active'));
            
            this.classList.add('active');
            const section = document.getElementById(sectionId + 'Section');
            if (section) {
                section.classList.add('active');
                
                if (sectionId === 'products') {
                    loadProducts();
                } else if (sectionId === 'employees') {
                    loadEmployees();
                }
            }
        });
    });
}


async function loadProducts() {
    try {
        const tbody = document.getElementById('productsTable');
        if (!tbody) return;
        
        tbody.innerHTML = '';
        
        const querySnapshot = await getDocs(collection(db, 'products'));
        
        if (querySnapshot.empty) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align: center; padding: 40px;">
                        Нет товаров. Добавьте первый товар!
                    </td>
                </tr>
            `;
            return;
        }
        
        querySnapshot.forEach((docItem) => {
            const product = docItem.data();
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${product.name || '—'}</td>
                <td>${product.category || '—'}</td>
                <td>${product.price || 0} ₽</td>
                <td>${product.stock || 0} шт.</td>
                <td>
                    <button onclick="editProduct('${docItem.id}')" class="btn-edit">✏️</button>
                    <button onclick="deleteProduct('${docItem.id}')" class="btn-delete">🗑️</button>
                </td>
            `;
            tbody.appendChild(row);
        });
        
    } catch (error) {
        console.error('Ошибка загрузки товаров:', error);
    }
}

function initProductForm() {
    const form = document.getElementById('addProductForm');
    if (!form) return;
    
    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const name = document.getElementById('productName').value;
        const category = document.getElementById('productCategory').value;
        const price = parseFloat(document.getElementById('productPrice').value);
        const stock = parseInt(document.getElementById('productStock').value) || 0;
        const ingredients = document.getElementById('productIngredients').value;
        
        if (!name || !category || !price) {
            alert('Заполните обязательные поля: название, категория и цена');
            return;
        }
        
        try {
            await addDoc(collection(db, 'products'), {
                name,
                category,
                price,
                stock,
                ingredients,
                createdAt: new Date().toISOString()
            });
            
            alert('Товар успешно добавлен!');
            form.reset();
            hideAddProductForm();
            
            await loadProducts();
            await loadStats();
            
        } catch (error) {
            console.error('Ошибка добавления товара:', error);
            alert('Ошибка: ' + error.message);
        }
    });
}

window.showAddProductForm = function() {
    document.getElementById('addProductForm').style.display = 'block';
    document.getElementById('productName').focus();
};

window.hideAddProductForm = function() {
    document.getElementById('addProductForm').style.display = 'none';
    document.getElementById('addProductForm').reset();
};

window.deleteProduct = async function(productId) {
    if (!confirm('Вы уверены, что хотите удалить этот товар?')) {
        return;
    }
    
    try {
        await deleteDoc(doc(db, 'products', productId));
        alert('Товар удален');
        
        await loadProducts();
        await loadStats();
        
    } catch (error) {
        console.error('Ошибка удаления:', error);
        alert('Ошибка удаления: ' + error.message);
    }
};

window.editProduct = function(productId) {
    alert('Редактирование товара (функция в разработке)\nID товара: ' + productId);
};

async function loadEmployees() {
    try {
        const tbody = document.getElementById('employeesTable');
        if (!tbody) return;
        
        tbody.innerHTML = '<tr><td colspan="6">Загрузка...</td></tr>';
        
        const employeesSnapshot = await getDocs(collection(db, 'employees'));
        
        tbody.innerHTML = '';
        
        if (employeesSnapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="6">Нет сотрудников</td></tr>';
            return;
        }
        
        const locations = await getDocs(collection(db, 'locations'));
        const locationMap = {};
        locations.forEach(doc => {
            locationMap[doc.id] = doc.data().name;
        });
        
        employeesSnapshot.forEach((docItem) => {
            const employee = docItem.data();
            const row = document.createElement('tr');
            
            let locationName = '—';
            if (employee.locationId && locationMap[employee.locationId]) {
                locationName = locationMap[employee.locationId];
            } else if (employee.location) {
                locationName = employee.location;
            }
            
            row.innerHTML = `
                <td>${employee.name || '—'}</td>
                <td>${employee.position || '—'}</td>
                <td>${employee.phone || '—'}</td>
                <td>${employee.salary ? employee.salary + ' ₽' : '—'}</td>
                <td>
                    <span class="status-badge ${employee.status || (employee.isActive ? 'active' : 'inactive')}">
                        ${getStatusLabel(employee.status || (employee.isActive ? 'active' : 'inactive'))}
                    </span>
                </td>
                <td>
                    <button onclick="editEmployee('${docItem.id}')" class="btn-edit">✏️</button>
                    <button onclick="deleteEmployee('${docItem.id}')" class="btn-delete">🗑️</button>
                </td>
            `;
            tbody.appendChild(row);
        });
        
    } catch (error) {
        console.error('Ошибка загрузки сотрудников:', error);
        const tbody = document.getElementById('employeesTable');
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="6">Ошибка загрузки</td></tr>';
        }
    }
}

async function loadLocationsForSelect() {
    try {
        const selectAdd = document.getElementById('employeeLocation');
        const selectEdit = document.getElementById('editEmployeeLocation');
        
        if (!selectAdd || !selectEdit) return;
        
        selectAdd.innerHTML = '<option value="">Не указана</option>';
        selectEdit.innerHTML = '<option value="">Не указана</option>';
        
        const locationsSnapshot = await getDocs(collection(db, 'locations'));
        
        locationsSnapshot.forEach((docItem) => {
            const location = docItem.data();
            if (location.isActive !== false) {
                const optionAdd = document.createElement('option');
                optionAdd.value = docItem.id;
                optionAdd.textContent = location.name || 'Точка';
                selectAdd.appendChild(optionAdd);
                
                const optionEdit = optionAdd.cloneNode(true);
                selectEdit.appendChild(optionEdit);
            }
        });
        
    } catch (error) {
        console.error('Ошибка загрузки точек:', error);
    }
}

function getStatusLabel(status) {
    const statuses = {
        'active': 'Активен',
        'inactive': 'Неактивен'
    };
    return statuses[status] || status;
}

function initEmployeeForms() {

    const addForm = document.getElementById('addEmployeeForm');
    if (addForm) {
        addForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const name = document.getElementById('employeeName').value;
            const position = document.getElementById('employeePosition').value;
            const phone = document.getElementById('employeePhone').value;
            const salary = parseFloat(document.getElementById('employeeSalary').value) || 0;
            const locationId = document.getElementById('employeeLocation').value;
            const status = document.getElementById('employeeStatus').value;
            
            if (!name || !position) {
                alert('Заполните обязательные поля: ФИО и должность');
                return;
            }
            
            try {
                await addDoc(collection(db, 'employees'), {
                    name,
                    position,
                    phone,
                    salary,
                    locationId: locationId || null,
                    status,
                    isActive: status === 'active',
                    createdAt: new Date().toISOString()
                });
                
                alert('Сотрудник успешно добавлен!');
                addForm.reset();
                hideAddEmployeeForm();
                
                await loadEmployees();
                await loadStats();
                
            } catch (error) {
                console.error('Ошибка добавления сотрудника:', error);
                alert('Ошибка: ' + error.message);
            }
        });
    }
    
    const editForm = document.getElementById('editEmployeeForm');
    if (editForm) {
        editForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const employeeId = document.getElementById('editEmployeeId').value;
            const name = document.getElementById('editEmployeeName').value;
            const position = document.getElementById('editEmployeePosition').value;
            const phone = document.getElementById('editEmployeePhone').value;
            const salary = parseFloat(document.getElementById('editEmployeeSalary').value) || 0;
            const locationId = document.getElementById('editEmployeeLocation').value;
            const status = document.getElementById('editEmployeeStatus').value;
            
            if (!employeeId || !name || !position) {
                alert('Заполните обязательные поля');
                return;
            }
            
            try {

                const employeeRef = doc(db, 'employees', employeeId);
                const updates = {
                    name,
                    position,
                    phone,
                    salary,
                    locationId: locationId || null,
                    status,
                    isActive: status === 'active',
                    updatedAt: new Date().toISOString()
                };
                
                await updateDoc(employeeRef, updates);
                
                alert('Сотрудник обновлен!');
                editForm.reset();
                hideEditEmployeeForm();
                
                // Перезагружаем список сотрудников и статистику
                await loadEmployees();
                await loadStats();
                
            } catch (error) {
                console.error('Ошибка обновления сотрудника:', error);
                alert('Ошибка обновления: ' + error.message);
            }
        });
    }
}

window.showAddEmployeeForm = function() {
    document.getElementById('addEmployeeForm').style.display = 'block';
    document.getElementById('editEmployeeForm').style.display = 'none';
    document.getElementById('employeeName').focus();
};

window.hideAddEmployeeForm = function() {
    document.getElementById('addEmployeeForm').style.display = 'none';
    document.getElementById('addEmployeeForm').reset();
};

window.showEditEmployeeForm = function() {
    document.getElementById('editEmployeeForm').style.display = 'block';
    document.getElementById('addEmployeeForm').style.display = 'none';
};

window.hideEditEmployeeForm = function() {
    document.getElementById('editEmployeeForm').style.display = 'none';
    document.getElementById('editEmployeeForm').reset();
};

window.editEmployee = async function(employeeId) {
    try {
        const employeeDoc = await getDoc(doc(db, 'employees', employeeId));
        
        if (!employeeDoc.exists()) {
            alert('Сотрудник не найден');
            return;
        }
        
        const employeeData = employeeDoc.data();
        
        document.getElementById('editEmployeeId').value = employeeId;
        document.getElementById('editEmployeeName').value = employeeData.name || '';
        document.getElementById('editEmployeePosition').value = employeeData.position || '';
        document.getElementById('editEmployeePhone').value = employeeData.phone || '';
        document.getElementById('editEmployeeSalary').value = employeeData.salary || '';
        
        const locationSelect = document.getElementById('editEmployeeLocation');
        if (employeeData.locationId && locationSelect) {
            locationSelect.value = employeeData.locationId;
        }
        
        const statusSelect = document.getElementById('editEmployeeStatus');
        if (employeeData.status) {
            statusSelect.value = employeeData.status;
        } else if (employeeData.isActive !== undefined) {
            statusSelect.value = employeeData.isActive ? 'active' : 'inactive';
        }
        
        showEditEmployeeForm();
        
    } catch (error) {
        console.error('Ошибка редактирования сотрудника:', error);
        alert('Ошибка: ' + error.message);
    }
};

// Удаление сотрудника
window.deleteEmployee = async function(employeeId) {
    if (!confirm('Вы уверены, что хотите удалить этого сотрудника?')) {
        return;
    }
    
    try {
        await deleteDoc(doc(db, 'employees', employeeId));
        alert('Сотрудник удален');
        
        await loadEmployees();
        await loadStats();
        
    } catch (error) {
        console.error('Ошибка удаления сотрудника:', error);
        alert('Ошибка удаления: ' + error.message);
    }
};