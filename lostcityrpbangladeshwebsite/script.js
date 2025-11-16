// --- User Authentication ---

// IMPORTANT: In a real application, this should be managed on a secure backend.
// Add the Discord IDs of your admins here.
const ADMIN_IDS = ['812098489429000222']; // Add new admin IDs here

document.addEventListener('DOMContentLoaded', () => {
    // This function handles the login process after redirect from Discord
    handleDiscordLogin();

    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const [accessToken, tokenType] = [fragment.get('access_token'), fragment.get('token_type')];

    if (accessToken) {
        // If we have an access token, fetch the user's data from Discord
        fetch('https://discord.com/api/users/@me', {
            headers: {
                authorization: `${tokenType} ${accessToken}`,
            },
        })
        .then(result => result.json())
        .then(response => {
            const { username, id, avatar } = response;
            const avatarUrl = avatar ? `https://cdn.discordapp.com/avatars/${id}/${avatar}.png` : 'https://cdn.discordapp.com/embed/avatars/0.png';
            
            const userData = {
                username: username,
                id: id,
                avatar: avatarUrl,
                isAdmin: ADMIN_IDS.includes(id)
            };

            // Store user data in localStorage to persist the login
            localStorage.setItem('discordUser', JSON.stringify(userData));
            
            // Clean the token from the URL
            window.location.hash = '';
            updateNavForLoggedInUser(userData);
        })
        .catch(console.error);
    }

    // Initialize UI components and event listeners first
    initializeCartSystem();
    initializeGeneralEventListeners();
    
    // Initialize page-specific components
    if (document.querySelector('.staff-slider-wrapper')) {
        initializeStaffSlider();
    }
    if (document.querySelector('.shop-grid')) {
        initializeShopAnimations();
    }
    if (document.querySelector('.gallery-grid')) {
        initializeGalleryAnimations();
    }

    // Check for logged-in user on every page load
    const storedUser = localStorage.getItem('discordUser');
    const isAdminPage = document.querySelector('.admin-dashboard');

    if (isAdminPage) {
        // This is the admin page, so we must perform a strict check.
        if (storedUser) {
            const userData = JSON.parse(storedUser);
            if (userData.isAdmin) {
                // User is an admin, render the dashboard.
                updateNavForLoggedInUser(userData); // Show admin profile on this page too
                renderAdminDashboard(); // This was missing
            } else {
                // User is logged in, but NOT an admin.
                alert('Access Denied. You are not an admin.');
                window.location.href = 'index.html';
            }
        } else {
            // User is not logged in at all.
            alert('Access Denied. Please log in as an admin.');
            window.location.href = 'index.html';
        }
    } else if (storedUser) {
        // This is a regular page, just show the user's profile.
        const userData = JSON.parse(storedUser);
        updateNavForLoggedInUser(userData);

        // If on a page with the "My Orders" section, render the user's orders
        if (document.getElementById('my-orders')) {
            document.getElementById('my-orders').style.display = 'block';
            renderUserOrders(userData.id);
        }
    }
});

function updateNavForLoggedInUser(userData) {
    document.querySelector('.nav-discord-button').style.display = 'none';
    const profileElement = document.querySelector('.user-profile');
    profileElement.style.display = 'flex';
    profileElement.querySelector('.user-avatar').src = userData.avatar;
    profileElement.querySelector('.user-name').textContent = userData.username;

    profileElement.querySelector('.logout-button').addEventListener('click', () => {
        localStorage.removeItem('discordUser');
        window.location.reload(); // Reload the page to show the login button again
    });

    // Show admin link if user is an admin
    if (userData.isAdmin) {
        document.querySelectorAll('.admin-link').forEach(link => link.style.display = 'block');
    }
}

// --- End of User Authentication ---

function initializeCartSystem() {
    updateCartUI();

    const cartIcon = document.querySelector('.cart-icon-wrapper');
    const cartModalOverlay = document.querySelector('.cart-modal-overlay');
    const closeCartBtn = document.querySelector('.close-cart-btn');
    const addToCartButtons = document.querySelectorAll('.shop-buy-button');
    const cartItemsContainer = document.querySelector('.cart-items');
    const checkoutBtn = document.querySelector('.checkout-btn');

    if (cartIcon) {
        cartIcon.addEventListener('click', () => cartModalOverlay.classList.add('active'));
    }
    if (closeCartBtn) {
        closeCartBtn.addEventListener('click', () => cartModalOverlay.classList.remove('active'));
    }
    if (cartModalOverlay) {
        cartModalOverlay.addEventListener('click', (e) => {
            if (e.target === cartModalOverlay) {
                cartModalOverlay.classList.remove('active');
            }
        });
    }

    addToCartButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            e.preventDefault();
            const id = button.dataset.id;
            const name = button.dataset.name;
            const price = parseFloat(button.previousElementSibling.dataset.price);
            addToCart(id, name, price);
        });
    });

    if (cartItemsContainer) {
        cartItemsContainer.addEventListener('click', (e) => {
            const target = e.target;
            const id = target.dataset.id;

            if (target.classList.contains('remove-item-btn')) {
                cart = cart.filter(item => item.id !== id);
            } else if (target.classList.contains('quantity-btn')) {
                const item = cart.find(item => item.id === id);
                if (!item) return;
                const change = parseInt(target.dataset.change);
                item.quantity += change;
                if (item.quantity <= 0) cart = cart.filter(i => i.id !== id);
            }
            saveCart();
            updateCartUI();
        });
    }

    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', () => {
            const firstName = document.getElementById('first-name-input').value;
            const lastName = document.getElementById('last-name-input').value;
            const email = document.getElementById('email-input').value;
            const citizenId = document.getElementById('citizen-id-input').value;
            const paypalId = document.getElementById('paypal-id-input').value;
            const user = JSON.parse(localStorage.getItem('discordUser'));

            if (!user) {
                alert('You must be logged in to place an order.');
                return;
            }

            if (cart.length === 0) {
                alert('Your cart is empty.');
                return;
            }

            if (!firstName.trim() || !lastName.trim() || !email.trim() || !citizenId.trim() || !paypalId.trim()) {
                alert('Please fill out all fields before submitting.');
                return;
            }

            submitOrder({ firstName, lastName, email, citizenId, paypalId, user });
        });
    }
}

// --- Shopping Cart System ---

let cart = JSON.parse(localStorage.getItem('cart')) || [];

const cartIcon = document.querySelector('.cart-icon-wrapper');
const cartModalOverlay = document.querySelector('.cart-modal-overlay');
const cartItemsContainer = document.querySelector('.cart-items');
const cartCountElement = document.querySelector('.cart-count');
const cartTotalPriceElement = document.getElementById('cart-total-price');

function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
}

function updateCartUI() {
    if (!cartItemsContainer) return; // Only run on pages with a cart

    // Clear current cart items
    cartItemsContainer.innerHTML = '';
    let totalCount = 0;
    let totalPrice = 0;

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<p>Your cart is empty.</p>';
    } else {
        cart.forEach(item => {
            totalCount += item.quantity;
            totalPrice += item.price * item.quantity;

            const cartItemElement = document.createElement('div');
            cartItemElement.className = 'cart-item-row';
            cartItemElement.innerHTML = `
                <div class="cart-item-details">
                    <h4>${item.name}</h4>
                    <p>$${item.price.toFixed(2)}</p>
                </div>
                <div class="cart-item-actions">
                    <button class="quantity-btn" data-id="${item.id}" data-change="-1">-</button>
                    <span>${item.quantity}</span>
                    <button class="quantity-btn" data-id="${item.id}" data-change="1">+</button>
                    <button class="remove-item-btn" data-id="${item.id}">Remove</button>
                </div>
            `;
            cartItemsContainer.appendChild(cartItemElement);
        });
    }

    cartCountElement.textContent = totalCount;
    cartTotalPriceElement.textContent = `$${totalPrice.toFixed(2)}`;
}

function addToCart(id, name, price) {
    const existingItem = cart.find(item => item.id === id);
    if (existingItem) {
        existingItem.quantity++;
    } else {
        cart.push({ id, name, price, quantity: 1 });
    }
    saveCart();
    updateCartUI();
}

function submitOrder(orderDetails) {
    const { firstName, lastName, email, citizenId, paypalId, user } = orderDetails;
    // Get existing orders or create a new array
    let orders = JSON.parse(localStorage.getItem('orders')) || [];

    // Create the new order object
    const newOrder = {
        orderId: Date.now(), // Simple unique ID
        user: {
            username: user.username,
            id: user.id
        },
        firstName: firstName,
        lastName: lastName,
        email: email,
        citizenId: citizenId,
        items: cart,
        totalPrice: cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
        paypalId: paypalId,
        status: 'Pending',
        redeemCode: null
    };

    // Add the new order and save to localStorage
    orders.push(newOrder);
    localStorage.setItem('orders', JSON.stringify(orders));

    // Clear the cart and UI
    cart = [];
    saveCart();
    updateCartUI();

    // Close modal and show success message
    const cartModalOverlay = document.querySelector('.cart-modal-overlay');
    cartModalOverlay.classList.remove('active');
    renderUserOrders(user.id); // Refresh the user's order list
    alert('Order submitted successfully! An admin will review it shortly.');
}

// --- Admin Dashboard Logic ---

function renderAdminDashboard() {
    const orders = JSON.parse(localStorage.getItem('orders')) || [];
    const tbody = document.getElementById('orders-tbody');
    tbody.innerHTML = ''; // Clear existing rows

    orders.forEach(order => {
        const itemsHtml = order.items.map(item => `${item.name} (x${item.quantity})`).join('<br>');
        const contactHtml = `${order.firstName} ${order.lastName}<br>${order.email}`;
        const redeemCodeInput = `<input type="text" class="redeem-code-input" data-order-id="${order.orderId}" value="${order.redeemCode || ''}" placeholder="Enter code...">`;
        const saveCodeBtn = `<button class="save-code-btn" data-order-id="${order.orderId}">Save</button>`;
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${order.orderId}</td>
            <td>${order.user.username} (${order.user.id})</td>
            <td>${contactHtml}</td>
            <td>${order.citizenId}</td>
            <td>${itemsHtml}</td>
            <td>${order.paypalId}</td>
            <td>${redeemCodeInput}${saveCodeBtn}</td>
            <td><button class="approve-btn ${order.status !== 'Pending' ? 'approved' : ''}" data-order-id="${order.orderId}">${order.status}</button></td>
        `;
        tbody.appendChild(row);
    });

    // Add event listeners for approve buttons
    tbody.querySelectorAll('.approve-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            if (e.target.textContent !== 'Pending') return;
            
            const orderId = parseInt(e.target.dataset.orderId);
            let allOrders = JSON.parse(localStorage.getItem('orders'));
            const orderToUpdate = allOrders.find(o => o.orderId === orderId);

            if (!orderToUpdate) return;

            // Show confirmation modal
            const modalOverlay = document.querySelector('.admin-confirm-modal-overlay');
            const modalContent = modalOverlay.querySelector('.admin-confirm-content');
            const confirmBtn = modalOverlay.querySelector('.admin-confirm-btn');

            modalContent.innerHTML = `
                <p>Are you sure you want to approve this order?</p>
                <p><strong>User:</strong> ${orderToUpdate.user.username}</p>
                <p><strong>PayPal ID:</strong> ${orderToUpdate.paypalId}</p>
            `;

            modalOverlay.classList.add('active');

            // Clone and replace the button to remove old event listeners
            const newConfirmBtn = confirmBtn.cloneNode(true);
            confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);

            newConfirmBtn.addEventListener('click', () => {
                approveOrder(orderId);
                modalOverlay.classList.remove('active');
            });
        });
    });

    // Add listeners for closing the confirmation modal
    const modalOverlay = document.querySelector('.admin-confirm-modal-overlay');
    if (modalOverlay) {
        modalOverlay.querySelector('.admin-cancel-btn').addEventListener('click', () => {
            modalOverlay.classList.remove('active');
        });
        modalOverlay.querySelector('.admin-confirm-close-btn').addEventListener('click', () => {
            modalOverlay.classList.remove('active');
        });
    }

    tbody.querySelectorAll('.save-code-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const orderId = parseInt(e.target.dataset.orderId);
            const codeInput = tbody.querySelector(`.redeem-code-input[data-order-id="${orderId}"]`);
            const code = codeInput.value.trim();
            
            let allOrders = JSON.parse(localStorage.getItem('orders'));
            const orderToUpdate = allOrders.find(o => o.orderId === orderId);
            orderToUpdate.redeemCode = code;
            if (code && orderToUpdate.status === 'Approved') orderToUpdate.status = 'Code Sent';
            localStorage.setItem('orders', JSON.stringify(allOrders));
            renderAdminDashboard();
        });
    });
}

function approveOrder(orderId) {
    let allOrders = JSON.parse(localStorage.getItem('orders'));
    const orderToUpdate = allOrders.find(o => o.orderId === orderId);
    if (orderToUpdate) {
        orderToUpdate.status = 'Approved';
        localStorage.setItem('orders', JSON.stringify(allOrders));
        renderAdminDashboard(); // Re-render the table
    }
}

function renderUserOrders(userId) {
    const allOrders = JSON.parse(localStorage.getItem('orders')) || [];
    const userOrders = allOrders.filter(order => order.user.id === userId);
    const tbody = document.getElementById('my-orders-tbody');
    const noOrdersMessage = document.querySelector('.no-orders-message');

    if (!tbody) return; // Don't run if the element doesn't exist

    tbody.innerHTML = ''; // Clear existing rows

    if (userOrders.length === 0) {
        noOrdersMessage.style.display = 'block';
    } else {
        noOrdersMessage.style.display = 'none';
        userOrders.reverse().forEach(order => { // Show most recent orders first
            const itemsHtml = order.items.map(item => `${item.name} (x${item.quantity})`).join(', ');
            const row = document.createElement('tr');
            row.dataset.orderId = order.orderId; // Add order ID for click handling
            row.innerHTML = `
                <td>${order.orderId}</td>
                <td>${itemsHtml}</td>
                <td>$${order.totalPrice.toFixed(2)}</td>
                <td>${order.status}</td>
            `;
            tbody.appendChild(row);
        });
    }
}

// --- Order Details Modal Logic ---
const orderDetailsModalOverlay = document.querySelector('.order-details-modal-overlay');
const closeOrderDetailsBtn = document.querySelector('.close-order-details-btn');
const myOrdersTbody = document.getElementById('my-orders-tbody');

if (myOrdersTbody) {
    myOrdersTbody.addEventListener('click', (e) => {
        const row = e.target.closest('tr');
        if (!row) return;

        const orderId = parseInt(row.dataset.orderId);
        const allOrders = JSON.parse(localStorage.getItem('orders')) || [];
        const order = allOrders.find(o => o.orderId === orderId);

        if (order) {
            populateOrderDetails(order);
            orderDetailsModalOverlay.classList.add('active');
        }
    });
}

if (closeOrderDetailsBtn) {
    closeOrderDetailsBtn.addEventListener('click', () => orderDetailsModalOverlay.classList.remove('active'));
}

function populateOrderDetails(order) {
    document.getElementById('order-details-id').textContent = `Order #${order.orderId}`;
    
    // Update progress bar
    const progressBarFill = document.querySelector('.progress-bar-fill');
    const status = order.status;
    let progress = '0%';
    if (status === 'Approved') progress = '50%';
    if (status === 'Code Sent') progress = '100%';
    progressBarFill.style.width = progress;

    // Populate items
    const itemsContainer = document.getElementById('order-details-items');
    itemsContainer.innerHTML = '<h4>Items:</h4>' + order.items.map(item => `<p>${item.name} (x${item.quantity})</p>`).join('');

    // Show redeem code if available
    const redeemCodeWrapper = document.getElementById('order-redeem-code-wrapper');
    if (order.status === 'Code Sent' && order.redeemCode) {
        redeemCodeWrapper.style.display = 'block';
        redeemCodeWrapper.innerHTML = `
            <h4>Your Redeem Code:</h4>
            <p style="background: #0a0e27; padding: 1rem; border-radius: 5px; font-weight: bold; letter-spacing: 2px;">${order.redeemCode}</p>
        `;
    } else {
        redeemCodeWrapper.style.display = 'none';
    }
}

function initializeGeneralEventListeners() {
    // Create animated particles
    const particlesContainer = document.getElementById('particles');
    if (particlesContainer) {
        for (let i = 0; i < 20; i++) {
            const particle = document.createElement('div');
            particle.className = 'particle';
            particle.style.width = Math.random() * 100 + 50 + 'px';
            particle.style.height = particle.style.width;
            particle.style.left = Math.random() * 100 + '%';
            particle.style.top = Math.random() * 100 + '%';
            particle.style.animationDelay = Math.random() * 10 + 's';
            particle.style.animationDuration = (Math.random() * 10 + 15) + 's';
            particlesContainer.appendChild(particle);
        }
    }

    // Smooth scrolling for navigation links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });

    // Intersection Observer for timeline animations
    const timelineItems = document.querySelectorAll('.timeline-item');
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateX(0)';
            }
        });
    }, { threshold: 0.3 });

    timelineItems.forEach((item, index) => {
        item.style.opacity = '0';
        item.style.transition = 'all 0.6s ease';
        if (index % 2 === 0) {
            item.style.transform = 'translateX(-50px)';
        } else {
            item.style.transform = 'translateX(50px)';
        }
        observer.observe(item);
    });

    // Add active state to navigation
    window.addEventListener('scroll', () => {
        const sections = document.querySelectorAll('section');
        const navLinks = document.querySelectorAll('.nav-links a');
        
        let current = '';
        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            if (window.scrollY >= sectionTop - 200) {
                current = section.getAttribute('id');
            }
        });

        navLinks.forEach(link => {
            link.classList.remove('active');
            const href = link.getAttribute('href');
            if (href.includes('#') && href.split('#')[1] === current) {
                link.classList.add('active');
            }
        });
    });

    // Optional: Add parallax effect to hero section
    window.addEventListener('scroll', () => {
        const scrolled = window.pageYOffset;
        const hero = document.querySelector('.hero-content');
        if (hero) {
            hero.style.transform = `translateY(${scrolled * 0.5}px)`;
            hero.style.opacity = 1 - scrolled / 500;
        }
    });
}

function initializeGalleryAnimations() {
    const galleryItems = document.querySelectorAll('.gallery-item');
    const galleryObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry, index) => {
            if (entry.isIntersecting) {
                setTimeout(() => {
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                }, index * 100);
            }
        });
    }, { threshold: 0.1 });

    galleryItems.forEach(item => {
        item.style.opacity = '0';
        item.style.transform = 'translateY(30px)';
        item.style.transition = 'all 0.5s ease';
        galleryObserver.observe(item);
    });
}

function initializeShopAnimations() {
    const shopItems = document.querySelectorAll('.shop-item');
    const shopObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry, index) => {
            if (entry.isIntersecting) {
                setTimeout(() => {
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                }, index * 100);
            }
        });
    }, { threshold: 0.1 });

    shopItems.forEach(item => {
        item.style.opacity = '0';
        item.style.transform = 'translateY(30px)';
        item.style.transition = 'all 0.5s ease';
        shopObserver.observe(item);
    });
}

function initializeStaffSlider() {
    const staffGrid = document.querySelector('.staff-grid');
    const prevBtn = document.getElementById('prev-staff');
    const nextBtn = document.getElementById('next-staff');
    const staffSection = document.getElementById('staff');
    let currentIndex = 0;
    let autoSlideInterval;

    function updateSlider() {
        if (!staffGrid) return;
        const staffMember = document.querySelector('.staff-member');
        if (!staffMember) return;

        const gap = parseInt(window.getComputedStyle(staffGrid).gap);
        const cardWidth = staffMember.offsetWidth;
        const slideWidth = cardWidth + gap;

        const container = document.querySelector('.staff-slider-container');
        const visibleCards = Math.floor(container.offsetWidth / slideWidth);
        const totalCards = staffGrid.children.length;
        const maxIndex = totalCards > visibleCards ? totalCards - visibleCards : 0;

        if (currentIndex > maxIndex) currentIndex = 0;
        if (currentIndex < 0) currentIndex = maxIndex;

        staffGrid.style.transform = `translateX(-${currentIndex * slideWidth}px)`;
    }

    function startAutoSlide() {
        stopAutoSlide();
        autoSlideInterval = setInterval(() => {
            currentIndex++;
            updateSlider();
        }, 1000);
    }

    function stopAutoSlide() {
        clearInterval(autoSlideInterval);
    }

    const handleManualSlide = (direction) => {
        stopAutoSlide();
        currentIndex += direction;
        updateSlider();
        startAutoSlide();
    };

    nextBtn.addEventListener('click', () => handleManualSlide(1));
    prevBtn.addEventListener('click', () => handleManualSlide(-1));

    const staffSliderObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                startAutoSlide();
            } else {
                stopAutoSlide();
            }
        });
    }, { threshold: 0.1 });

    staffSliderObserver.observe(staffSection);
    window.addEventListener('resize', updateSlider);
    updateSlider();
}

function handleDiscordLogin() {
    // This function is now empty as its logic was moved into the main DOMContentLoaded listener
    // It's kept here to show the structure, but can be removed.
}