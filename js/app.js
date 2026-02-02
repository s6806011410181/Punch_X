// ================= CONFIGURATION =================
// ลิงก์ Web App ล่าสุดของคุณ
const API_URL = 'https://script.google.com/macros/s/AKfycbz2rrgy1Io-_TLoc9RBQrZXn5VUr_yUdtCIJK8bBlhW4endwZ3tFlOaCkmFLdjjs4WB/exec'; 

const PROMPTPAY_ID = "0613126058";

// ================= STATE =================
let cart = [];
let menuData = [];
let staffInterval;

// ================= INITIALIZATION =================
document.addEventListener('DOMContentLoaded', () => {
    const page = window.location.hash.replace('#', '') || 'home';
    showPage(page);
});

function showPage(pageId) {
    document.querySelectorAll('.page-section').forEach(el => el.style.display = 'none');
    
    const target = document.getElementById(`page-${pageId}`);
    if(target) target.style.display = 'block';

    clearInterval(staffInterval);

    if (pageId === 'home') {
        loadMenu();
    } else if (pageId === 'history') {
        loadHistory();
    } else if (pageId === 'staff') {
        loadOrdersForStaff();
        staffInterval = setInterval(loadOrdersForStaff, 10000);
    } else if (pageId === 'staff-menu') {
        loadStaffMenu();
    }
}

// ================= CUSTOMER: MENU & CART =================
function loadMenu() {
    // GET request ส่ง action ใน URL อยู่แล้ว
    fetch(`${API_URL}?action=getMenu`)
        .then(res => res.json())
        .then(res => {
            if(res.status === 'success') {
                menuData = res.data;
                renderMenu(menuData);
            }
        })
        .catch(err => console.error("Menu Load Error:", err))
        .finally(() => {
            const loader = document.getElementById('menu-loading');
            if(loader) loader.style.display = 'none';
        });
}

function renderMenu(items) {
    const container = document.getElementById('menu-container');
    container.innerHTML = '';
    
    if(items.length === 0) {
        container.innerHTML = '<div class="col-12 text-center mt-5">ยังไม่มีเมนูอาหาร</div>';
        return;
    }

    items.forEach(item => {
        container.innerHTML += `
        <div class="col-6 col-md-4 col-lg-3 mb-4">
            <div class="card food-card h-100 shadow-sm border-0">
                <img src="${item.img}" class="card-img-top" alt="${item.name}" referrerpolicy="no-referrer" style="height: 180px; object-fit: cover;">
                <div class="card-body p-3 d-flex flex-column">
                    <h6 class="card-title fw-bold text-truncate">${item.name}</h6>
                    <p class="card-text text-success mb-auto fw-bold">${item.price} บาท</p>
                    <button class="btn btn-sm btn-outline-primary mt-2 w-100" onclick="addToCart('${item.id}')">
                        <i class="fas fa-plus"></i> เพิ่ม
                    </button>
                </div>
            </div>
        </div>`;
    });
}

function addToCart(id) {
    const item = menuData.find(i => i.id == id);
    const existing = cart.find(c => c.id == id);
    if(existing) {
        existing.qty++;
    } else {
        cart.push({...item, qty: 1});
    }
    updateCartUI();
}

function updateCartUI() {
    const count = cart.reduce((sum, i) => sum + i.qty, 0);
    document.getElementById('cart-count').innerText = count;
}

function showCartModal() {
    const container = document.getElementById('cart-items');
    container.innerHTML = '';
    let total = 0;

    if(cart.length === 0) {
        container.innerHTML = '<p class="text-center text-muted py-3">ตะกร้าว่างเปล่า</p>';
        document.getElementById('btn-confirm-order').disabled = true;
    } else {
        document.getElementById('btn-confirm-order').disabled = false;
        cart.forEach((item, index) => {
            total += item.price * item.qty;
            container.innerHTML += `
            <div class="d-flex justify-content-between align-items-center mb-2 border-bottom pb-2">
                <div>
                    <span class="fw-bold">${item.name}</span><br>
                    <small class="text-muted">${item.price} x ${item.qty}</small>
                </div>
                <div class="d-flex align-items-center">
                    <span class="me-2 fw-bold">${item.price * item.qty}</span>
                    <button class="btn btn-sm btn-light text-danger" onclick="removeFromCart(${index})">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </div>`;
        });
    }
    
    document.getElementById('cart-total').innerText = total.toFixed(2);
    
    // Reset View
    document.getElementById('checkout-section').style.display = 'none';
    document.getElementById('btn-confirm-order').style.display = 'block';
    document.getElementById('btn-submit-slip').style.display = 'none';
    
    new bootstrap.Modal(document.getElementById('cartModal')).show();
}

function removeFromCart(index) {
    cart.splice(index, 1);
    const modal = bootstrap.Modal.getInstance(document.getElementById('cartModal'));
    modal.hide();
    updateCartUI();
    setTimeout(showCartModal, 200);
}

// ================= CUSTOMER: PAYMENT =================
function proceedToPayment() {
    const total = parseFloat(document.getElementById('cart-total').innerText);
    
    // สร้าง QR Code (ส่ง total ไปเป็นตัวเลขตรงๆ)
    try {
        const payload = generatePayload(PROMPTPAY_ID, total); 
        document.getElementById('qrcode').innerHTML = ""; 
        new QRCode(document.getElementById('qrcode'), {
            text: payload,
            width: 180,
            height: 180,
            correctLevel: QRCode.CorrectLevel.L
        });
    } catch (e) {
        alert("ไม่สามารถสร้าง QR Code ได้: " + e.message);
        return;
    }
    
    document.getElementById('checkout-section').style.display = 'block';
    document.getElementById('btn-confirm-order').style.display = 'none';
    document.getElementById('btn-submit-slip').style.display = 'block';
}

function submitOrder() {
    const fileInput = document.getElementById('slip-input');
    
    if(fileInput.files.length === 0) {
        alert('กรุณาอัพโหลดสลิปการโอนเงิน');
        return;
    }

    const btn = document.getElementById('btn-submit-slip');
    const originalText = btn.innerText;
    
    btn.innerText = 'กำลังย่อรูปและส่งข้อมูล...';
    btn.disabled = true;

    const file = fileInput.files[0];
    const reader = new FileReader();

    reader.onload = function(e) {
        // --- เริ่มกระบวนการย่อรูป ---
        const img = new Image();
        img.src = e.target.result;
        
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            const MAX_WIDTH = 800; 
            const MAX_HEIGHT = 800;
            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > MAX_WIDTH) {
                    height *= MAX_WIDTH / width;
                    width = MAX_WIDTH;
                }
            } else {
                if (height > MAX_HEIGHT) {
                    width *= MAX_HEIGHT / height;
                    height = MAX_HEIGHT;
                }
            }

            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);

            const resizedBase64 = canvas.toDataURL('image/jpeg', 0.7);

            const orderData = {
                // action ไม่ต้องใส่ใน body แล้ว เพราะใส่ใน URL แทน
                items: cart,
                total: parseFloat(document.getElementById('cart-total').innerText),
                slipImage: resizedBase64
            };

            // ⚠️ สำคัญ: ใส่ ?action=placeOrder ใน URL
            fetch(API_URL + '?action=placeOrder', {
                method: 'POST',
                body: JSON.stringify(orderData)
            })
            .then(res => res.json())
            .then(res => {
                if(res.status === 'success') {
                    alert('✅ แจ้งโอนเงินเรียบร้อย! ขอบคุณครับ');
                    let myOrders = JSON.parse(localStorage.getItem('myOrders') || '[]');
                    myOrders.push(res.orderId);
                    localStorage.setItem('myOrders', JSON.stringify(myOrders));

                    cart = [];
                    updateCartUI();
                    bootstrap.Modal.getInstance(document.getElementById('cartModal')).hide();
                    showPage('history');
                } else {
                    alert('เกิดข้อผิดพลาดจากระบบ: ' + res.message);
                }
            })
            .catch(err => {
                console.error("Error:", err);
                alert("ส่งข้อมูลไม่สำเร็จ: " + err.message);
            })
            .finally(() => {
                btn.innerText = originalText;
                btn.disabled = false;
            });
        };
    };
    reader.readAsDataURL(file);
}

// ================= CUSTOMER: HISTORY =================
function loadHistory() {
    const container = document.getElementById('history-container');
    container.innerHTML = '<p class="text-center mt-3">กำลังโหลด...</p>';
    
    const myOrders = JSON.parse(localStorage.getItem('myOrders') || '[]');

    fetch(`${API_URL}?action=getOrders`)
    .then(res => res.json())
    .then(res => {
        container.innerHTML = '';
        const allOrders = res.data;
        const userOrders = allOrders.filter(o => myOrders.includes(o.orderId));

        if(userOrders.length === 0) {
            container.innerHTML = '<p class="text-center text-muted mt-5">ไม่มีประวัติการสั่งซื้อ</p>';
            return;
        }

        userOrders.forEach(order => {
            let badgeClass = 'bg-secondary';
            if(order.status.includes('รับ')) badgeClass = 'bg-primary';
            if(order.status.includes('เสิร์ฟ')) badgeClass = 'bg-success';
            if(order.status.includes('ยกเลิก')) badgeClass = 'bg-danger';

            const itemsText = order.items.map(i => `${i.name} (${i.qty})`).join(', ');

            container.innerHTML += `
            <div class="list-group-item list-group-item-action flex-column align-items-start mb-2 shadow-sm border rounded">
                <div class="d-flex w-100 justify-content-between">
                    <h6 class="mb-1 fw-bold">Order: ${order.orderId}</h6>
                    <small>${new Date(order.timestamp).toLocaleTimeString()}</small>
                </div>
                <p class="mb-1 text-truncate">${itemsText}</p>
                <div class="d-flex w-100 justify-content-between align-items-center mt-2">
                    <small class="fw-bold">${order.total} บาท</small>
                    <span class="badge ${badgeClass}">${order.status}</span>
                </div>
            </div>`;
        });
    });
}

// ================= STAFF: DASHBOARD =================
let currentStaffOrders = [];

function loadOrdersForStaff() {
    const container = document.getElementById('staff-orders-container');
    
    fetch(`${API_URL}?action=getOrders`)
    .then(res => res.json())
    .then(res => {
        container.innerHTML = '';
        currentStaffOrders = res.data;
        
        const activeOrders = currentStaffOrders.filter(o => !o.status.includes('เสิร์ฟ') && !o.status.includes('ยกเลิก')); 

        if(activeOrders.length === 0) {
            container.innerHTML = '<div class="col-12 text-center mt-5 text-muted">ไม่มีออเดอร์ค้าง</div>';
            return;
        }

        activeOrders.forEach(order => {
            let cardClass = order.status === 'รอการยืนยัน' ? 'border-warning' : 'border-primary';
            
            container.innerHTML += `
            <div class="col-md-6 col-lg-4 mb-3">
                <div class="card ${cardClass} shadow-sm h-100" style="cursor:pointer" onclick="openStaffModal('${order.orderId}')">
                    <div class="card-body">
                        <div class="d-flex justify-content-between">
                            <h5 class="card-title text-primary">${order.orderId}</h5>
                            <span class="badge bg-dark">${order.status}</span>
                        </div>
                        <p class="card-text small mb-2 text-muted">เวลา: ${new Date(order.timestamp).toLocaleTimeString()}</p>
                        <p class="card-text fw-bold">ยอด: ${order.total} บาท</p>
                    </div>
                </div>
            </div>`;
        });
    });
}

function openStaffModal(orderId) {
    const order = currentStaffOrders.find(o => o.orderId === orderId);
    if(!order) return;

    const body = document.getElementById('staff-order-detail-body');
    const actions = document.getElementById('staff-order-actions');
    
    const itemsHtml = order.items.map(i => 
        `<li class="list-group-item d-flex justify-content-between">
            <span>${i.name}</span>
            <span class="badge bg-light text-dark rounded-pill">x${i.qty}</span>
        </li>`
    ).join('');

    let slipHtml = order.slipUrl ? 
        `<div class="text-center mt-3"><a href="${order.slipUrl}" target="_blank" class="btn btn-sm btn-info text-white"><i class="fas fa-image"></i> ดูสลิปการโอน</a></div>` : 
        `<div class="alert alert-secondary mt-3 p-1 text-center small">ไม่มีสลิป</div>`;

    body.innerHTML = `
        <ul class="list-group list-group-flush mb-2">${itemsHtml}</ul>
        <div class="d-flex justify-content-between fw-bold p-2 bg-light rounded">
            <span>ยอดรวม</span>
            <span>${order.total} บาท</span>
        </div>
        ${slipHtml}
    `;

    actions.innerHTML = `
        <button class="btn btn-outline-danger me-auto" onclick="updateOrderStatus('${orderId}', 'ออเดอร์ยกเลิก')">ยกเลิก</button>
        <button class="btn btn-primary" onclick="updateOrderStatus('${orderId}', 'รับออเดอร์แล้ว')">รับออเดอร์</button>
        <button class="btn btn-success" onclick="updateOrderStatus('${orderId}', 'เสิร์ฟอาหารแล้ว')">เสิร์ฟแล้ว</button>
    `;

    new bootstrap.Modal(document.getElementById('orderDetailModal')).show();
}

function updateOrderStatus(orderId, newStatus) {
    if(!confirm(`เปลี่ยนสถานะเป็น "${newStatus}"?`)) return;

    // ⚠️ สำคัญ: ใส่ ?action=updateStatus ใน URL
    fetch(API_URL + '?action=updateStatus', {
        method: 'POST',
        body: JSON.stringify({ orderId, newStatus })
    })
    .then(res => res.json())
    .then(res => {
        if(res.status === 'success') {
            bootstrap.Modal.getInstance(document.getElementById('orderDetailModal')).hide();
            loadOrdersForStaff();
        }
    });
}

// ================= STAFF: MENU MANAGEMENT =================
const addMenuForm = document.getElementById('add-menu-form');
if(addMenuForm) {
    addMenuForm.addEventListener('submit', function(e) {
        e.preventDefault();
        addNewMenu();
    });
}

function loadStaffMenu() {
    const container = document.getElementById('staff-menu-list');
    container.innerHTML = '<tr><td colspan="4" class="text-center">กำลังโหลด...</td></tr>';

    fetch(`${API_URL}?action=getMenu`)
    .then(res => res.json())
    .then(res => {
        container.innerHTML = '';
        if(res.data.length === 0) {
            container.innerHTML = '<tr><td colspan="4" class="text-center">ไม่มีข้อมูล</td></tr>';
            return;
        }
        res.data.forEach(item => {
            container.innerHTML += `
            <tr>
                <td><img src="${item.img}" class="rounded" width="50" height="50" style="object-fit:cover" referrerpolicy="no-referrer"></td>
                <td>${item.name}</td>
                <td>${item.price}</td>
                <td><button class="btn btn-sm btn-outline-danger" onclick="deleteMenu('${item.id}')"><i class="fas fa-trash"></i></button></td>
            </tr>`;
        });
    });
}

function addNewMenu() {
    const name = document.getElementById('menu-name').value;
    const price = document.getElementById('menu-price').value;
    const fileInput = document.getElementById('menu-img');

    if(fileInput.files.length === 0) return alert("เลือกรูปด้วยครับ");

    const btn = document.getElementById('btn-add-menu');
    btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
    btn.disabled = true;

    const reader = new FileReader();
    reader.onload = function(e) {
        // ⚠️ สำคัญ: ใส่ ?action=addMenuItem ใน URL
        fetch(API_URL + '?action=addMenuItem', {
            method: 'POST',
            body: JSON.stringify({
                name: name,
                price: price,
                image: e.target.result
            })
        })
        .then(res => res.json())
        .then(res => {
            if(res.status === 'success') {
                document.getElementById('add-menu-form').reset();
                loadStaffMenu();
                alert("เพิ่มเมนูสำเร็จ");
            } else {
                alert("Error: " + res.message);
            }
        })
        .finally(() => {
            btn.innerHTML = 'บันทึก';
            btn.disabled = false;
        });
    };
    reader.readAsDataURL(fileInput.files[0]);
}

function deleteMenu(id) {
    if(!confirm("ยืนยันลบเมนูนี้?")) return;
    
    // ⚠️ สำคัญ: ใส่ ?action=deleteMenuItem ใน URL
    fetch(API_URL + '?action=deleteMenuItem', {
        method: 'POST',
        body: JSON.stringify({ id: id })
    })
    .then(res => res.json())
    .then(res => {
        if(res.status === 'success') loadStaffMenu();
        else alert("ลบไม่สำเร็จ");
    });
}