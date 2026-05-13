const API_BASE_URL = `${window.location.origin}/api`;

let authToken = localStorage.getItem('authToken');
let currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
let selectedProduct = null;

function money(value) {
    return (Number(value) || 0).toFixed(2);
}

function showError(message) {
    const errorElement = document.getElementById('errorMessage');
    if (errorElement) {
        errorElement.textContent = message;
    } else {
        alert(message);
    }
}

function getStoredCart() {
    return JSON.parse(sessionStorage.getItem('cartItems') || '[]');
}

function saveStoredCart(items) {
    sessionStorage.setItem('cartItems', JSON.stringify(items));
}

function clearStoredCart() {
    sessionStorage.removeItem('cartItems');
}

function continueAddingItems() {
    window.location.href = 'home.html';
}

function selectedProductFromQuery() {
    const params = new URLSearchParams(window.location.search);
    const itemName = params.get('item');
    const rawPrice = params.get('price');

    if (!itemName) {
        return null;
    }

    return {
        id: itemName.toLowerCase().replace(/\s+/g, '-'),
        name: itemName,
        basePrice: Number(String(rawPrice || '0').replace(/[^0-9.]/g, '')) || 0
    };
}

function loadSelectedProduct() {
    selectedProduct = JSON.parse(localStorage.getItem('selectedProduct') || 'null') || selectedProductFromQuery();

    if (!selectedProduct || !selectedProduct.name) {
        return null;
    }

    localStorage.setItem('selectedProduct', JSON.stringify(selectedProduct));
    return selectedProduct;
}

function requireLogin() {
    const protectedPage = ['home.html', 'order.html', 'staff.html', 'order-confirmation.html']
        .some(page => window.location.pathname.endsWith(page));

    if (protectedPage && !authToken) {
        window.location.href = 'index.html';
        return false;
    }

    return true;
}

function updateLoginFields() {
    const userType = document.getElementById('userType')?.value;
    const nameGroup = document.getElementById('nameGroup');
    const passwordGroup = document.getElementById('passwordGroup');
    const customerName = document.getElementById('customerName');
    const password = document.getElementById('password');

    if (!nameGroup || !passwordGroup || !customerName || !password) {
        return;
    }

    const isUser = userType === 'user';
    const isStaff = userType === 'staff';

    nameGroup.style.display = isUser ? 'block' : 'none';
    passwordGroup.style.display = isStaff ? 'block' : 'none';
    customerName.required = isUser;
    password.required = isStaff;
}

async function validateLogin() {
    const userType = document.getElementById('userType').value;
    const customerName = document.getElementById('customerName')?.value.trim();
    const password = document.getElementById('password')?.value;

    if (!userType) {
        showError('Please select a user type.');
        return;
    }

    if (userType === 'user' && !customerName) {
        showError('Please enter your name.');
        return;
    }

    if (userType === 'staff' && !password) {
        showError('Please enter the staff password.');
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: userType === 'staff' ? 'staff' : customerName,
                password,
                userType
            })
        });

        const data = await response.json();

        if (!response.ok) {
            showError(data.message || 'Login failed.');
            return;
        }

        localStorage.setItem('authToken', data.token);
        localStorage.setItem('currentUser', JSON.stringify(data.user));
        authToken = data.token;
        currentUser = data.user;

        window.location.href = userType === 'staff' ? 'staff.html' : 'home.html';
    } catch (error) {
        showError(`Connection error: ${error.message}`);
    }
}

function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    clearStoredCart();
    window.location.href = 'index.html';
}

function captureStaticMenuOrders() {
    document.querySelectorAll('a[href^="order.html"]').forEach(link => {
        link.addEventListener('click', () => {
            const url = new URL(link.href, window.location.href);
            const itemName = url.searchParams.get('item') || link.closest('.card')?.querySelector('.card-title')?.textContent;
            const rawPrice = url.searchParams.get('price') || link.closest('.card')?.querySelector('strong')?.textContent;

            if (!itemName) {
                return;
            }

            localStorage.setItem('selectedProduct', JSON.stringify({
                id: itemName.toLowerCase().replace(/\s+/g, '-'),
                name: itemName.trim(),
                basePrice: Number(String(rawPrice || '0').replace(/[^0-9.]/g, '')) || 0
            }));
        });
    });
}

function setupCategoryFiltering() {
    const menuCards = Array.from(document.querySelectorAll('[data-category]')).filter(card => card.querySelector('.card'));

    document.querySelectorAll('.nav-link[data-category]').forEach(link => {
        link.addEventListener('click', function(e) {
            const category = this.getAttribute('data-category');

            if (category === 'about') {
                e.preventDefault();
                document.querySelector('section')?.scrollIntoView({ behavior: 'smooth' });
                return;
            }

            if (category === 'contact us') {
                e.preventDefault();
                document.querySelector('.container-fluid.bg-dark')?.scrollIntoView({ behavior: 'smooth' });
                return;
            }

            e.preventDefault();
            document.querySelectorAll('.nav-link[data-category]').forEach(nav => nav.classList.remove('active'));
            this.classList.add('active');

            menuCards.forEach(card => {
                card.style.display = category === 'all' || card.getAttribute('data-category') === category ? 'block' : 'none';
            });
        });
    });
}

function setupSearch() {
    const searchInput = document.getElementById('searchInput');

    if (!searchInput) {
        return;
    }

    searchInput.addEventListener('input', function() {
        const searchTerm = this.value.toLowerCase();

        document.querySelectorAll('[data-category]').forEach(card => {
            const title = card.querySelector('.card-title')?.textContent.toLowerCase();
            if (title) {
                card.style.display = title.includes(searchTerm) ? 'block' : 'none';
            }
        });
    });
}

function calculateRate(basePrice, portionSize) {
    const additions = {
        small: 0,
        medium: 2,
        large: 4
    };

    return Number(basePrice || 0) + (additions[portionSize] || 0);
}

function updateRate() {
    const product = loadSelectedProduct();

    if (!product) {
        return;
    }

    const portionSize = document.getElementById('portionSize')?.value || 'small';
    const quantity = Math.max(1, Number(document.getElementById('quantity')?.value) || 1);
    const itemRate = calculateRate(product.basePrice, portionSize);

    document.getElementById('itemName').textContent = product.name;
    document.getElementById('itemPrice').textContent = money(product.basePrice);
    document.getElementById('rate').textContent = money(itemRate * quantity);
}

function updateCartDisplay() {
    const cartItemsList = document.getElementById('cartItems');
    const totalRate = document.getElementById('totalRate');

    if (!cartItemsList || !totalRate) {
        return;
    }

    const cartItems = getStoredCart();
    cartItemsList.innerHTML = '';

    if (cartItems.length === 0) {
        cartItemsList.innerHTML = '<li>Your cart is empty.</li>';
        totalRate.textContent = '0.00';
        return;
    }

    let total = 0;

    cartItems.forEach((item, index) => {
        const listItem = document.createElement('li');
        listItem.textContent = `${item.quantity}x ${item.itemName} (${item.portionSize}) - $${money(item.subtotal)}`;

        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.textContent = 'Remove';
        removeButton.className = 'remove-item';
        removeButton.onclick = () => {
            const items = getStoredCart();
            items.splice(index, 1);
            saveStoredCart(items);
            updateCartDisplay();
        };

        listItem.appendChild(removeButton);
        cartItemsList.appendChild(listItem);
        total += Number(item.subtotal) || 0;
    });

    totalRate.textContent = money(total);
}

function addToCart() {
    const product = loadSelectedProduct();

    if (!product || !product.name || !product.basePrice) {
        alert('Please choose a menu item first.');
        window.location.href = 'home.html';
        return;
    }

    const portionSize = document.getElementById('portionSize')?.value || 'small';
    const quantity = Math.max(1, Number(document.getElementById('quantity')?.value) || 1);
    const itemRate = calculateRate(product.basePrice, portionSize);
    const cart = getStoredCart();

    cart.push({
        itemName: product.name,
        portionSize,
        quantity,
        itemRate,
        subtotal: Number((itemRate * quantity).toFixed(2))
    });

    saveStoredCart(cart);
    updateCartDisplay();
}

async function placeOrder() {
    if (!authToken) {
        alert('Please log in first.');
        window.location.href = 'index.html';
        return;
    }

    const cartItems = getStoredCart();

    if (cartItems.length === 0) {
        alert('Your cart is empty. Please add an item before placing the order.');
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({
                items: cartItems,
                customerName: currentUser?.username || ''
            })
        });

        const data = await response.json();

        if (!response.ok) {
            alert(data.message || 'Failed to place order.');
            return;
        }

        sessionStorage.setItem('placedOrder', JSON.stringify(data));
        clearStoredCart();
        window.location.href = `order-confirmation.html?orderId=${data.id}`;
    } catch (error) {
        alert(`Error placing order: ${error.message}`);
    }
}

async function loadStaffOrders() {
    const ordersList = document.getElementById('ordersList');

    if (!ordersList) {
        return;
    }

    if (!authToken) {
        window.location.href = 'index.html';
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/orders`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const orders = await response.json();

        if (!response.ok) {
            ordersList.innerHTML = `<p>${orders.message || 'Unable to load orders.'}</p>`;
            return;
        }

        renderSalesSummary(orders);
        ordersList.innerHTML = '';

        if (!orders.length) {
            ordersList.innerHTML = '<p>No orders have been placed yet.</p>';
            return;
        }

        orders.forEach(order => {
            const orderDiv = document.createElement('div');
            orderDiv.className = 'order';

            const itemsHTML = order.items.map(item => (
                `<li>${item.quantity}x ${item.itemName} (${item.portionSize}) - $${money(item.itemRate)} each</li>`
            )).join('');

            orderDiv.innerHTML = `
                <h3>Order #${order.id}</h3>
                <p><strong>Customer:</strong> ${order.customerName || 'Guest'}</p>
                <p><strong>Status:</strong> ${order.status}</p>
                <ul class="order-details">${itemsHTML}</ul>
                <p class="total">Total: $${money(order.totalAmount)}</p>
                <p class="muted">Placed: ${new Date(order.createdAt).toLocaleString()}</p>
                <div class="actions">
                    <button type="button" onclick="updateOrderStatus(${order.id}, 'preparing')">Preparing</button>
                    <button type="button" onclick="updateOrderStatus(${order.id}, 'ready')">Ready</button>
                    <button type="button" onclick="updateOrderStatus(${order.id}, 'completed')">Completed</button>
                    <button type="button" onclick="updateOrderStatus(${order.id}, 'cancelled')">Cancel</button>
                    <button type="button" onclick="deleteOrder(${order.id})">Delete</button>
                </div>
            `;

            ordersList.appendChild(orderDiv);
        });
    } catch (error) {
        ordersList.innerHTML = `<p>Error loading orders: ${error.message}</p>`;
    }
}

function renderSalesSummary(orders) {
    const dailySales = document.getElementById('dailySales');
    const monthlySales = document.getElementById('monthlySales');

    if (!dailySales || !monthlySales) {
        return;
    }

    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const monthKey = now.toISOString().slice(0, 7);
    const activeOrders = orders.filter(order => order.status !== 'cancelled');

    const todayTotal = activeOrders
        .filter(order => String(order.createdAt || '').slice(0, 10) === todayKey)
        .reduce((sum, order) => sum + (Number(order.totalAmount) || 0), 0);

    const monthTotal = activeOrders
        .filter(order => String(order.createdAt || '').slice(0, 7) === monthKey)
        .reduce((sum, order) => sum + (Number(order.totalAmount) || 0), 0);

    dailySales.textContent = `$${money(todayTotal)}`;
    monthlySales.textContent = `$${money(monthTotal)}`;
}

async function updateOrderStatus(orderId, status) {
    try {
        const response = await fetch(`${API_BASE_URL}/orders/${orderId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({ status })
        });

        if (!response.ok) {
            throw new Error('Failed to update order.');
        }

        loadStaffOrders();
    } catch (error) {
        alert(error.message);
    }
}

async function deleteOrder(orderId) {
    if (!confirm('Delete this order?')) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/orders/${orderId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (!response.ok) {
            throw new Error('Failed to delete order.');
        }

        loadStaffOrders();
    } catch (error) {
        alert(error.message);
    }
}

function renderConfirmation() {
    const orderTableBody = document.querySelector('#orderTable tbody');

    if (!orderTableBody) {
        return;
    }

    const params = new URLSearchParams(window.location.search);
    const order = JSON.parse(sessionStorage.getItem('placedOrder') || 'null');
    const orderNumber = document.getElementById('orderNumber');

    if (orderNumber) {
        orderNumber.textContent = order?.id || params.get('orderId') || '-';
    }

    if (!order || !Array.isArray(order.items)) {
        orderTableBody.innerHTML = '<tr><td colspan="3">No order details found.</td></tr>';
        document.getElementById('totalPrice').textContent = '$0.00';
        return;
    }

    orderTableBody.innerHTML = '';

    order.items.forEach(item => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${item.itemName}</td>
            <td>${item.quantity}</td>
            <td>$${money(item.subtotal)}</td>
        `;
        orderTableBody.appendChild(row);
    });

    document.getElementById('totalPrice').textContent = `$${money(order.totalAmount)}`;
}

document.addEventListener('DOMContentLoaded', function() {
    if (!requireLogin()) {
        return;
    }

    captureStaticMenuOrders();
    setupCategoryFiltering();
    setupSearch();
    updateLoginFields();

    document.getElementById('userType')?.addEventListener('change', updateLoginFields);

    if (document.getElementById('itemName')) {
        if (!loadSelectedProduct()) {
            alert('Please choose a menu item first.');
            window.location.href = 'home.html';
            return;
        }

        updateRate();
        updateCartDisplay();
    }

    if (document.getElementById('ordersList')) {
        loadStaffOrders();
    }

    renderConfirmation();
});
