let totalPoin = 0;
let selectedReward = null;
let selectedQuantity = 1;
let currentCategoryFilter = "all";
let currentHistoryFilter = "all";
let rewardsData = [];
let userExchangeHistory = [];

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
    // 1. Fetch User Poin
    const poinResponse = await fetch("/api/get-poin");
    const poinData = await poinResponse.json();
    if (poinData.success) {
      totalPoin = parseInt(poinData.poin) || 0;
    }

    // 2. Fetch Rewards
    const rewardsResponse = await fetch("/api/all-rewards");
    const rewardsResult = await rewardsResponse.json();
    if (rewardsResult.success && rewardsResult.data) {
      rewardsData = rewardsResult.data.map((item) => {
        // Map database jenis_reward to front-end category names
        let category = "goods";
        const jr = item.jenis_reward ? item.jenis_reward.toLowerCase() : "";
        if (jr === "makanan" || jr === "food") category = "food";
        else if (jr === "minuman" || jr === "drink") category = "drink";
        else if (jr === "barang" || jr === "goods") category = "goods";

        return {
          id: item.id_reward,
          name: item.nama_reward,
          points: parseInt(item.poin_dibutuhkan) || 0,
          stock: parseInt(item.stok) || 0,
          category: category,
          desc: item.deskripsi || "Reward menarik untuk Anda",
        };
      });
    }

    // 3. Fetch Exchange History
    const historyResponse = await fetch("/api/reward-history");
    const historyData = await historyResponse.json();
    if (historyData.success && historyData.data) {
      userExchangeHistory = historyData.data;
    }

    // Render displays
    updatePoinDisplay();
    renderRewards();
    renderUserExchangeHistory();
  } catch (error) {
    console.error("Error loading reward data from server:", error);
    showNotification("Gagal memuat data dari server!", "error");
  }
}

function updatePoinDisplay() {
  const rewardPoinDisplay = document.getElementById("rewardPoinDisplay");
  if (rewardPoinDisplay)
    rewardPoinDisplay.innerText = totalPoin.toLocaleString("id-ID");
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

function renderUserExchangeHistory() {
  const tbody = document.getElementById("exchangeHistoryBody");
  if (!tbody) return;

  let filteredData = userExchangeHistory;
  if (currentHistoryFilter !== "all") {
    filteredData = userExchangeHistory.filter(
      (item) => item.status === currentHistoryFilter,
    );
  }

  tbody.innerHTML = "";
  if (filteredData.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:15px; color:#5f7c8b;">Belum ada riwayat penukaran</td></tr>';
    return;
  }

  filteredData.forEach((item) => {
    const row = tbody.insertRow();
    row.insertCell(0).innerText = item.tanggal;
    row.insertCell(1).innerHTML =
      `<strong style="color:#2e7d64;">${item.reward}</strong>`;
    row.insertCell(2).innerHTML = `${item.jumlah} x`;
    row.insertCell(3).innerHTML =
      `<span style="color:#e9c46a; font-weight:600;">${item.totalPoin.toLocaleString()} poin</span>`;

    if (item.status === "pending") {
      row.insertCell(4).innerHTML =
        `<span class="status-badge-pending"><i class="fas fa-clock"></i> Menunggu Verifikasi</span>`;
    } else {
      row.insertCell(4).innerHTML =
        `<span class="status-badge-approved"><i class="fas fa-check-circle"></i> Disetujui</span>`;
    }
    row.insertCell(5).innerHTML =
      `<a href="#" class="detail-link" data-id="${item.id}">Lihat detail</a>`;
  });

  document
    .querySelectorAll("#exchangeHistoryBody .detail-link")
    .forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const id = link.getAttribute("data-id");
        const transaction = userExchangeHistory.find((t) => t.id === id);
        if (transaction) {
          showNotification(
            `✨ Detail penukaran: ${transaction.jumlah}x ${transaction.reward} pada ${transaction.tanggal}. Total poin: ${transaction.totalPoin.toLocaleString()} poin. Status: ${transaction.status === "pending" ? "Menunggu verifikasi" : "Telah disetujui"}.`,
            "info",
          );
        }
      });
    });
}

function renderRewards() {
  const container = document.getElementById("rewardItemsContainer");
  if (!container) return;

  let filteredRewards = rewardsData;
  if (currentCategoryFilter !== "all") {
    filteredRewards = rewardsData.filter(
      (reward) => reward.category === currentCategoryFilter,
    );
  }

  container.innerHTML = "";
  if (filteredRewards.length === 0) {
    container.innerHTML = '<div class="no-data" style="text-align:center; padding:30px; color:#5f7c8b;">Belum ada data reward tersedia</div>';
    return;
  }

  filteredRewards.forEach((reward) => {
    const isLowStock = reward.stock <= 5;
    const stockDisplay = reward.stock > 0 ? `${reward.stock} tersisa` : "Habis";
    const isOutOfStock = reward.stock <= 0;

    let categoryClass = "";
    let iconName = "";

    if (reward.category === "food") {
      categoryClass = "food";
      iconName = "fa-utensils";
    } else if (reward.category === "drink") {
      categoryClass = "drink";
      iconName = "fa-mug-hot";
    } else {
      categoryClass = "goods";
      iconName = "fa-box";
    }

    const rewardDiv = document.createElement("div");
    rewardDiv.className = "reward-item";
    rewardDiv.setAttribute("data-id", reward.id);

    rewardDiv.innerHTML = `
            <div class="reward-info">
                <div class="reward-icon ${categoryClass}">
                    <i class="fas ${iconName}"></i>
                </div>
                <div class="reward-details">
                    <h4>${escapeHtml(reward.name)}</h4>
                    <p>${escapeHtml(reward.desc)}</p>
                </div>
            </div>
            <div class="reward-stock ${isLowStock && reward.stock > 0 ? "low-stock" : ""}">
                <i class="fas fa-boxes"></i>
                <span>Stok: ${stockDisplay}</span>
            </div>
            <div class="reward-price">
                <i class="fas fa-star"></i> ${reward.points.toLocaleString()} poin/unit
            </div>
            <div class="exchange-control">
                <div class="quantity-selector">
                    <button class="qty-minus" data-id="${reward.id}" ${isOutOfStock ? "disabled" : ""}>-</button>
                    <span id="qty-${reward.id}">1</span>
                    <button class="qty-plus" data-id="${reward.id}" ${isOutOfStock ? "disabled" : ""}>+</button>
                </div>
                <div class="total-points">
                    Total: <strong id="total-${reward.id}">${reward.points.toLocaleString()}</strong> poin
                </div>
                <button class="exchange-btn" data-id="${reward.id}" ${isOutOfStock ? "disabled" : ""}>
                    <i class="fas fa-exchange-alt"></i> Tukar
                </button>
            </div>
        `;
    container.appendChild(rewardDiv);
  });

  // Event listener quantity
  filteredRewards.forEach((reward) => {
    const minusBtn = document.querySelector(
      `.qty-minus[data-id="${reward.id}"]`,
    );
    const plusBtn = document.querySelector(`.qty-plus[data-id="${reward.id}"]`);
    const qtySpan = document.getElementById(`qty-${reward.id}`);
    const totalSpan = document.getElementById(`total-${reward.id}`);

    if (minusBtn) {
      minusBtn.addEventListener("click", () => {
        let currentQty = parseInt(qtySpan.innerText);
        if (currentQty > 1) {
          currentQty--;
          qtySpan.innerText = currentQty;
          totalSpan.innerText = (reward.points * currentQty).toLocaleString();
        }
      });
    }

    if (plusBtn) {
      plusBtn.addEventListener("click", () => {
        let currentQty = parseInt(qtySpan.innerText);
        if (currentQty < reward.stock) {
          currentQty++;
          qtySpan.innerText = currentQty;
          totalSpan.innerText = (reward.points * currentQty).toLocaleString();
        } else {
          showNotification(
            `⚠️ Stok tidak mencukupi! Maksimal ${reward.stock} item.`,
            "error",
          );
        }
      });
    }
  });

  // Event listener tukar
  document.querySelectorAll(".exchange-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const id = btn.dataset.id;
      const reward = rewardsData.find((r) => r.id === id);
      const qtySpan = document.getElementById(`qty-${reward.id}`);
      const quantity = parseInt(qtySpan.innerText);

      if (reward && reward.stock >= quantity) {
        const totalPointsNeeded = reward.points * quantity;

        if (totalPoin >= totalPointsNeeded) {
          selectedReward = reward;
          selectedQuantity = quantity;

          document.getElementById("confirmMessage").innerHTML = `
                        Anda akan menukarkan <strong>${quantity}x ${escapeHtml(reward.name)}</strong><br>
                        Total poin yang dibutuhkan: <strong style="color:#e9c46a;">${totalPointsNeeded.toLocaleString()} poin</strong><br>
                        Stok setelah ditukar: <strong>${reward.stock - quantity}</strong> (setelah disetujui admin)
                    `;
          document.getElementById("confirmModal").style.display = "block";
          document.body.style.overflow = "hidden";
        } else {
          showNotification(
            `❌ Poin tidak mencukupi! Butuh ${totalPointsNeeded.toLocaleString()} poin, Anda memiliki ${totalPoin.toLocaleString()} poin.`,
            "error",
          );
        }
      } else {
        showNotification(
          `❌ Stok tidak mencukupi! Tersedia ${reward.stock} item.`,
          "error",
        );
      }
    });
  });
}

async function processExchange() {
  if (selectedReward && selectedQuantity) {
    try {
      const response = await fetch("/api/tukar-reward", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-TOKEN": getCsrfToken()
        },
        body: JSON.stringify({
          id_reward: selectedReward.id,
          jumlah: selectedQuantity
        })
      });

      const data = await response.json();

      if (data.success) {
        showNotification(data.message, "success");
        closeConfirmModal();
        loadDataFromServer(); // Reload data from server
      } else {
        showNotification(data.message || "Gagal memproses penukaran", "error");
      }
    } catch (error) {
      console.error("Error exchanging reward:", error);
      showNotification("Terjadi kesalahan sistem saat memproses penukaran!", "error");
    } finally {
      selectedReward = null;
      selectedQuantity = 1;
    }
  }
}

function closeConfirmModal() {
  document.getElementById("confirmModal").style.display = "none";
  document.body.style.overflow = "";
}

// ========== ESCAPE HTML ==========
function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// Navigasi
const navToggle = document.getElementById("navToggle");
const navigation = document.getElementById("navigation");
const overlay = document.getElementById("overlay");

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

  // Filter kategori
  const categoryBtns = document.querySelectorAll(".category-btn");
  categoryBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      categoryBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentCategoryFilter = btn.dataset.category;
      renderRewards();
    });
  });

  // Filter status
  const filterBtns = document.querySelectorAll(".status-filter-btn");
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentHistoryFilter = btn.dataset.filter;
      renderUserExchangeHistory();
    });
  });

  // Modal events
  const modalClose = document.querySelector(".modal-close");
  const cancelConfirmBtn = document.getElementById("cancelConfirmBtn");
  const confirmExchangeBtn = document.getElementById("confirmExchangeBtn");

  if (modalClose) modalClose.addEventListener("click", closeConfirmModal);
  if (cancelConfirmBtn)
    cancelConfirmBtn.addEventListener("click", closeConfirmModal);
  if (confirmExchangeBtn)
    confirmExchangeBtn.addEventListener("click", processExchange);

  window.addEventListener("click", (e) => {
    const modal = document.getElementById("confirmModal");
    if (e.target === modal) closeConfirmModal();
  });
}

function init() {
  loadDataFromServer();
  initEventListeners();
}

document.addEventListener("DOMContentLoaded", init);