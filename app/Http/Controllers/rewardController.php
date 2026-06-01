<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Reward;
use App\Models\Transaksi;
use App\Models\TransaksiReward;
use App\Models\akun;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class rewardController extends Controller
{
    // Method untuk mendapatkan total stok reward
    public function getTotalStok()
    {
        $totalStok = Reward::sum('stok');
        
        return response()->json([
            'success' => true,
            'total_stok' => $totalStok
        ]);
    }
    
    // Method untuk mendapatkan semua data reward
    public function getAllRewards()
    {
        $rewards = Reward::all();
        
        return response()->json([
            'success' => true,
            'data' => $rewards
        ]);
    }
    
    // Method untuk menyimpan reward baru
    public function store(Request $request)
    {
        $request->validate([
            'nama_reward' => 'required|string|max:255',
            'jenis_reward' => 'required|string',
            'stok' => 'required|integer|min:0',
            'poin_dibutuhkan' => 'required|integer|min:0',
            'deskripsi' => 'nullable|string',
            'kategori' => 'required|string'
        ]);

        $jenis_reward = strtolower($request->jenis_reward);
        if ($jenis_reward === 'food' || $jenis_reward === 'makanan') {
            $jenis_reward = 'makanan';
        } elseif ($jenis_reward === 'drink' || $jenis_reward === 'minuman') {
            $jenis_reward = 'minuman';
        } else {
            $jenis_reward = 'barang';
        }
        
        $reward = Reward::create([
            'id_reward' => 'RW-' . strtoupper(Str::random(8)),
            'nama_reward' => $request->nama_reward,
            'jenis_reward' => $jenis_reward,
            'stok' => $request->stok,
            'poin_dibutuhkan' => $request->poin_dibutuhkan,
            'deskripsi' => $request->deskripsi,
            'gambar_reward' => '',
            'kategori' => 'pcs'
        ]);
        
        return response()->json([
            'success' => true,
            'message' => 'Reward berhasil ditambahkan',
            'data' => $reward
        ]);
    }
    
    // Method untuk update reward
    public function update(Request $request, $id)
    {
        $reward = Reward::find($id);
        
        if (!$reward) {
            return response()->json([
                'success' => false,
                'message' => 'Reward tidak ditemukan'
            ], 404);
        }
        
        $request->validate([
            'nama_reward' => 'required|string|max:255',
            'jenis_reward' => 'required|string',
            'stok' => 'required|integer|min:0',
            'poin_dibutuhkan' => 'required|integer|min:0',
            'deskripsi' => 'nullable|string',
            'kategori' => 'required|string'
        ]);

        $jenis_reward = strtolower($request->jenis_reward);
        if ($jenis_reward === 'food' || $jenis_reward === 'makanan') {
            $jenis_reward = 'makanan';
        } elseif ($jenis_reward === 'drink' || $jenis_reward === 'minuman') {
            $jenis_reward = 'minuman';
        } else {
            $jenis_reward = 'barang';
        }
        
        $reward->update([
            'nama_reward' => $request->nama_reward,
            'jenis_reward' => $jenis_reward,
            'stok' => $request->stok,
            'poin_dibutuhkan' => $request->poin_dibutuhkan,
            'deskripsi' => $request->deskripsi,
            'kategori' => 'pcs'
        ]);
        
        return response()->json([
            'success' => true,
            'message' => 'Reward berhasil diupdate',
            'data' => $reward
        ]);
    }
    
    // Method untuk hapus reward
    public function destroy($id)
    {
        $reward = Reward::find($id);
        
        if (!$reward) {
            return response()->json([
                'success' => false,
                'message' => 'Reward tidak ditemukan'
            ], 404);
        }
        
        $reward->delete();
        
        return response()->json([
            'success' => true,
            'message' => 'Reward berhasil dihapus'
        ]);
    }

    // ============================================
    // NEW METHODS FOR REWARD FLOW
    // ============================================

    // Method untuk tukar reward dari warga
    public function exchange(Request $request)
    {
        $userId = session('user_id');
        if (!$userId) {
            return response()->json([
                'success' => false,
                'message' => 'User tidak login'
            ], 401);
        }
        
        $request->validate([
            'id_reward' => 'required|string',
            'jumlah' => 'required|integer|min:1'
        ]);
        
        $reward = Reward::find($request->id_reward);
        if (!$reward) {
            return response()->json([
                'success' => false,
                'message' => 'Reward tidak ditemukan'
            ], 404);
        }
        
        if ($reward->stok < $request->jumlah) {
            return response()->json([
                'success' => false,
                'message' => 'Stok reward tidak mencukupi'
            ], 400);
        }
        
        $totalPoinNeeded = $reward->poin_dibutuhkan * $request->jumlah;
        
        $user = akun::where('id_user', $userId)->first();
        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User tidak ditemukan'
            ], 404);
        }

        if ($user->total_poin < $totalPoinNeeded) {
            return response()->json([
                'success' => false,
                'message' => 'Poin Anda tidak mencukupi untuk melakukan penukaran'
            ], 400);
        }
        
        DB::beginTransaction();
        try {
            // Potong poin langsung dari saldo user
            $user->total_poin -= $totalPoinNeeded;
            $user->poin_digunakan += $totalPoinNeeded;
            $user->save();
            
            // Update session
            session(['user_poin' => $user->total_poin]);
            
            // Simpan transaksi
            $idTransaksi = 'TX-' . strtoupper(Str::random(8));
            Transaksi::create([
                'id_transaksi' => $idTransaksi,
                'poin_transaksi' => $totalPoinNeeded,
                'tanggal_transaksi' => now()->toDateString(),
                'status_transaksi' => 0, // 0 = pending
                'id_user' => $userId
            ]);
            
            // Simpan detail transaksi_reward
            $idTransaksiReward = 'TR-' . strtoupper(Str::random(8));
            TransaksiReward::create([
                'id_transaksi_reward' => $idTransaksiReward,
                'jumlah_reward' => $request->jumlah,
                'id_transaksi' => $idTransaksi,
                'id_reward' => $reward->id_reward
            ]);
            
            DB::commit();
            
            return response()->json([
                'success' => true,
                'message' => 'Permintaan penukaran berhasil dibuat, silakan menunggu verifikasi admin!',
                'poin' => $user->total_poin
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Gagal memproses penukaran: ' . $e->getMessage()
            ], 500);
        }
    }

    // Method untuk mendapatkan riwayat penukaran warga
    public function getHistory()
    {
        $userId = session('user_id');
        if (!$userId) {
            return response()->json([
                'success' => false,
                'data' => []
            ]);
        }
        
        $transactions = Transaksi::where('id_user', $userId)
            ->join('transaksi_reward', 'transaksi.id_transaksi', '=', 'transaksi_reward.id_transaksi')
            ->join('reward', 'transaksi_reward.id_reward', '=', 'reward.id_reward')
            ->select(
                'transaksi.id_transaksi as id',
                'transaksi.tanggal_transaksi as tanggal',
                'reward.nama_reward as reward',
                'transaksi_reward.jumlah_reward as jumlah',
                'transaksi.poin_transaksi as totalPoin',
                'transaksi.status_transaksi as status'
            )
            ->orderBy('transaksi.tanggal_transaksi', 'desc')
            ->get();
            
        $transactions = $transactions->map(function ($item) {
            // Format tanggal Indonesia
            $item->tanggal = date('d M Y', strtotime($item->tanggal));
            $item->status = $item->status == 1 ? 'approved' : 'pending';
            return $item;
        });
        
        return response()->json([
            'success' => true,
            'data' => $transactions
        ]);
    }

    // Method untuk mendapatkan semua transaksi untuk verifikasi admin
    public function getAdminTransactions()
    {
        $transactions = Transaksi::join('transaksi_reward', 'transaksi.id_transaksi', '=', 'transaksi_reward.id_transaksi')
            ->join('reward', 'transaksi_reward.id_reward', '=', 'reward.id_reward')
            ->join('akun', 'transaksi.id_user', '=', 'akun.id_user')
            ->select(
                'transaksi.id_transaksi as id',
                'transaksi.tanggal_transaksi as tanggal',
                'akun.nama as nama',
                'reward.nama_reward as reward',
                'transaksi.poin_transaksi as poin',
                'transaksi.status_transaksi as status'
            )
            ->orderBy('transaksi.tanggal_transaksi', 'desc')
            ->get();
            
        $transactions = $transactions->map(function ($item) {
            $item->tanggal = date('d M Y', strtotime($item->tanggal));
            $item->status = $item->status == 1 ? 'approved' : 'pending';
            return $item;
        });
        
        return response()->json([
            'success' => true,
            'data' => $transactions
        ]);
    }

    // Method untuk menyetujui transaksi dari admin
    public function approveTransaction($id)
    {
        $transaksi = Transaksi::find($id);
        if (!$transaksi) {
            return response()->json([
                'success' => false,
                'message' => 'Transaksi tidak ditemukan'
            ], 404);
        }
        
        if ($transaksi->status_transaksi == 1) {
            return response()->json([
                'success' => false,
                'message' => 'Transaksi sudah disetujui sebelumnya'
            ], 400);
        }
        
        $transaksiReward = TransaksiReward::where('id_transaksi', $transaksi->id_transaksi)->first();
        if (!$transaksiReward) {
            return response()->json([
                'success' => false,
                'message' => 'Detail reward transaksi tidak ditemukan'
            ], 404);
        }
        
        $reward = Reward::find($transaksiReward->id_reward);
        if (!$reward) {
            return response()->json([
                'success' => false,
                'message' => 'Reward tidak ditemukan'
            ], 404);
        }
        
        if ($reward->stok < $transaksiReward->jumlah_reward) {
            return response()->json([
                'success' => false,
                'message' => 'Stok reward tidak mencukupi untuk disetujui'
            ], 400);
        }
        
        DB::beginTransaction();
        try {
            // Kurangi stok reward
            $reward->stok -= $transaksiReward->jumlah_reward;
            $reward->save();
            
            // Tandai transaksi sebagai disetujui
            $transaksi->status_transaksi = 1;
            $transaksi->save();
            
            DB::commit();
            
            return response()->json([
                'success' => true,
                'message' => 'Transaksi berhasil disetujui!'
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Gagal menyetujui transaksi: ' . $e->getMessage()
            ], 500);
        }
    }

    // Method untuk statistik dashboard admin
    public function getDashboardStats()
    {
        $totalStok = Reward::sum('stok');
        $pendingCount = Transaksi::where('status_transaksi', 0)->count();
        $totalTransaksi = Transaksi::count();
        
        return response()->json([
            'success' => true,
            'total_stok' => $totalStok,
            'pending_count' => $pendingCount,
            'total_transaksi' => $totalTransaksi
        ]);
    }
}