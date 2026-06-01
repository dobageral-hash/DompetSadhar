let pendingTransactions = [];
let approvedTransactions = [];
let currentVerifikasiTab = "pending";

const navToggle = document.getElementById("navToggle");
const navigation = document.getElementById("navigation");
const overlay = document.getElementById("overlay");

// ========== GET CSRF TOKEN ==========
function getCsrfToken() {
  const token = document.querySelector('meta[name="csrf-token"]');
  if (token) {
    return token.getAttribute("content");
  }
  return "";
}

// ========== LOAD DATA FROM SERVER ==========
async function loadDataFromServer() {
  try {
    const response = await fetch("/api/admin/reward-transactions");
    const result = await response.json();

    if (result.success && result.data) {
      // Split into pending and approved
      pendingTransactions = result.data.filter((t) => t.status === "pending");
      approvedTransactions = result.data.filter((t) => t.status === "approved");
    }

    renderVerifikasiTable();
  } catch (error) {
    console.error("Error fetching transactions for admin verification:", error);
    showNotification("Gagal memuat data transaksi!", "error");
  }
}

function renderVerifikasiTable() {
  const tbody = document.getElementById("verifikasiBody");
  const tableTitle = document.getElementById("tableTitle");

  if (!tbody) return;
  tbody.innerHTML = "";

  let data;
  if (currentVerifikasiTab === "pending") {
    data = pendingTransactions;
    tableTitle.innerText = "Transaksi Menunggu Verifikasi";
  } else {
    data = approvedTransactions;
    tableTitle.innerText = "Riwayat Transaksi Disetujui";
  }

  if (data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:15px; color:#5f7c8b;">Tidak ada data transaksi (${currentVerifikasiTab})</td></tr>`;
    return;
  }

  data.forEach((item) => {
    const row = tbody.insertRow();
    row.insertCell(0).innerText = item.tanggal;
    row.insertCell(1).innerHTML = `<strong>${escapeHtml(item.nama)}</strong>`;
    row.insertCell(2).innerHTML =
      `<span style="color:#2e7d64;">${escapeHtml(item.reward)}</span>`;
    row.insertCell(3).innerHTML =
      `<span style="color:#e9c46a; font-weight:600;">${item.poin.toLocaleString()} poin</span>`;

    if (currentVerifikasiTab === "pending") {
      row.insertCell(4).innerHTML =
        `<span class="status-badge-pending"><i class="fas fa-clock"></i> Pending</span>`;
      row.insertCell(5).innerHTML = `
                <button class="approve-btn" data-id="${item.id}"><i class="fas fa-check-circle"></i> Setujui</button>
                <a href="#" class="detail-link" data-tgl="${item.tanggal}" data-nama="${item.nama}" data-reward="${item.reward}" data-poin="${item.poin}">Detail</a>
            `;
    } else {
      row.insertCell(4).innerHTML =
        `<span class="status-badge-approved"><i class="fas fa-check-circle"></i> Disetujui</span>`;
      row.insertCell(5).innerHTML =
        `<a href="#" class="detail-link" data-tgl="${item.tanggal}" data-nama="${item.nama}" data-reward="${item.reward}" data-poin="${item.poin}">Lihat detail</a>`;
    }
  });

  if (currentVerifikasiTab === "pending") {
    document.querySelectorAll(".approve-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const id = btn.dataset.id;
        approveTransaction(id);
      });
    });
  }

  document.querySelectorAll(".detail-link").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const tgl = link.getAttribute("data-tgl");
      const nama = link.getAttribute("data-nama");
      const reward = link.getAttribute("data-reward");
      const poin = Number(link.getAttribute("data-poin")).toLocaleString();
      showNotification(`✨ Detail transaksi ${nama}: ${reward} (${poin} poin) pada ${tgl}`, "info");
    });
  });
}

async function approveTransaction(id) {
  try {
    const response = await fetch(`/api/admin/approve-transaksi/${id}`, {
      method: "POST",
      headers: {
        "X-CSRF-TOKEN": getCsrfToken()
      }
    });

    const data = await response.json();

    if (data.success) {
      showNotification(data.message, "success");
      loadDataFromServer(); // Reload table and split data
    } else {
      showNotification(data.message || "Gagal menyetujui transaksi", "error");
    }
  } catch (error) {
    console.error("Error approving transaction:", error);
    showNotification("Terjadi kesalahan sistem saat menyetujui transaksi!", "error");
  }
}

function showNotification(message, type = "success") {
  const notification = document.createElement("div");
  notification.className = `notification notification-${type}`;
  notification.innerHTML = `<i class="fas ${type === "success" ? "fa-check-circle" : type === "error" ? "fa-exclamation-circle" : "fa-info-circle"}"></i><span>${message}</span>`;
  document.body.appendChild(notification);
  setTimeout(() => {
    notification.style.animation = "slideOutRight 0.3s ease";
    setTimeout(() => notification.remove(), 300);
  }, 4000);
}

// ========== ESCAPE HTML ==========
function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function toggleNav() {
  if (navToggle) navToggle.classList.toggle("active");
  if (navigation) navigation.classList.toggle("active");
  if (overlay) overlay.classList.toggle("active");
}

function initEventListeners() {
  if (navToggle) navToggle.addEventListener("click", toggleNav);
  if (overlay) overlay.addEventListener("click", toggleNav);

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      showNotification(
        "🚪 Anda telah logout dari Dompet Sadhar. Sampai jumpa kembali! 🌱",
        "info",
      );
      setTimeout(() => {
        window.location.href = "/logout";
      }, 1000);
    });
  }

  const tabBtns = document.querySelectorAll(".tab-btn");
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentVerifikasiTab = btn.dataset.status;
      renderVerifikasiTable();
    });
  });
}

function init() {
  loadDataFromServer();
  initEventListeners();
}

document.addEventListener("DOMContentLoaded", init);