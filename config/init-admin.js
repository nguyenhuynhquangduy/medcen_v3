// initAdmin.js
const bcrypt = require('bcryptjs');
const db = require('../db/models/index');

const envpassword = process.env.PASS_ROOT || 'development';

async function initAdminAccount() {
    try {
        const root = await db.taikhoan.findOne({ where: { admin: 1 } });

        if (!root) {
            const hash = await bcrypt.hash(envpassword, 10);

            await db.taikhoan.create({
                MATK: 'ADMIN',
                username: 'root',
                password: hash,
                fullname: 'Quản trị viên',
                admin: 1,
                status: 'active',
                email: 'votinhkhuc@gmail.com',
            });

            console.log('✅ Tạo tài khoản admin mặc định: username=root');
        }
    } catch (err) {
        console.error('⚠️ Lỗi khi kiểm tra/tạo admin:', err);
    }
}

module.exports = initAdminAccount;
