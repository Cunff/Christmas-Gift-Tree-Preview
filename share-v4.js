// Christmas Gift Tree V4.1
// Kết nối Supabase
const URL_DB = "https://ndxvykxywqmffhricuib.supabase.co";
const KEY_DB = "sb_publishable_BkhLjHF_K0772V-00BN8UA_iNBQvBCU";

const enc = new TextEncoder();

const b64 = a => {
    let s = '';
    for (let i = 0; i < a.length; i += 8192) {
        s += String.fromCharCode(...a.subarray(i, i + 8192));
    }
    return btoa(s)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
};

const unb64 = s => Uint8Array.from(
    atob(s.replace(/-/g, '+').replace(/_/g, '/')),
    c => c.charCodeAt(0)
);

// Gọi cơ sở dữ liệu Supabase
async function rpc(name, body) {
    if (KEY_DB.startsWith('YOUR_')) {
        throw Error('Chưa cấu hình Supabase');
    }

    const r = await fetch(
        `${URL_DB}/rest/v1/rpc/${name}`,
        {
            method: 'POST',
            headers: {
                apikey: KEY_DB,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(20000)
        }
    );

    if (!r.ok) {
        throw Error(`Supabase: HTTP ${r.status}`);
    }

    return r.json();
}

// Lưu cây thông và tạo liên kết chia sẻ
export async function publish(state) {
    const key = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
    );

    const iv = crypto.getRandomValues(
        new Uint8Array(12)
    );

    const data = enc.encode(JSON.stringify(state));

    if (data.length > 2000000) {
        throw Error(
            'Ảnh quá lớn, hãy giảm số lượng ảnh'
        );
    }

    const cipher = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        data
    );

    const id = await rpc('gift_save', {
        p_data: b64(new Uint8Array(cipher)),
        p_iv: b64(iv)
    });

    const url = new URL(
        location.pathname,
        location.origin
    );

    url.searchParams.set('gift', id);

    url.hash = b64(
        new Uint8Array(
            await crypto.subtle.exportKey('raw', key)
        )
    );

    return url.href;
}

// Tải cây thông của người gửi
export async function receive() {
    const id = new URLSearchParams(
        location.search
    ).get('gift');

    if (!id) return null;

    const raw = unb64(location.hash.slice(1));

    if (raw.length !== 32) {
        throw Error('Liên kết thiếu khóa mở quà');
    }

    const row = await rpc('gift_read', {
        p_id: id
    });

    if (!row) {
        throw Error(
            'Liên kết không tồn tại hoặc đã hết hạn'
        );
    }

    const key = await crypto.subtle.importKey(
        'raw',
        raw,
        'AES-GCM',
        false,
        ['decrypt']
    );

    const decrypted = await crypto.subtle.decrypt(
        {
            name: 'AES-GCM',
            iv: unb64(row.iv)
        },
        key,
        unb64(row.data)
    );

    return JSON.parse(
        new TextDecoder().decode(decrypted)
    );
}
