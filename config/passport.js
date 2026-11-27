const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcryptjs');
const db = require('../db/models/index');
const loginAttemptService = require('../services/loginAttempt.service');

module.exports = function (passport) {
    passport.serializeUser((user, done) => {
        done(null, user.MATK ?? user.id);
    });

    passport.deserializeUser(async (MATK, done) => {
        try {
            const include = [];
            if (db.phanquyen && db.taikhoan_phanquyen) {
                include.push({
                    model: db.phanquyen,
                    as: 'phanquyens',
                    through: db.taikhoan_phanquyen
                });
            }

            const user = await db.taikhoan.findByPk(MATK, { include });
            if (!user || user.isDelete || (user.status && user.status !== 'active')) {
                return done(null, false);
            }

            const userData = user.toJSON();
            delete userData.password;
            userData.phanquyens = Array.isArray(userData.phanquyens)
                ? userData.phanquyens.map(q => q.tenquyen)
                : [];

            done(null, userData);
        } catch (err) {
            done(err);
        }
    });

    passport.use('signin', new LocalStrategy({
        usernameField: 'username',
        passwordField: 'password',
        passReqToCallback: true
    }, async (req, username, password, done) => {
        try {
            const cleanUsername = String(username || '').trim();
            const rawPassword = String(password || '');

            if (!cleanUsername || !rawPassword) {
                return done(null, false, {
                    message: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.'
                });
            }

            const user = await db.taikhoan.scope('withPassword').findOne({
                where: {
                    username: cleanUsername,
                    isDelete: false
                }
            });

            // Kiểm tra tài khoản có đang bị khóa 10 phút hay không
            const lockStatus = await loginAttemptService.checkLock(cleanUsername, user);
            if (lockStatus.locked) {
                return done(null, false, {
                    message: `Tài khoản "${cleanUsername}" đang bị tạm khóa do đăng nhập sai quá ${loginAttemptService.MAX_ATTEMPTS} lần. Vui lòng thử lại sau ${lockStatus.remainingText}.`
                });
            }

            if (!user) {
                const failure = await loginAttemptService.recordFailure(cleanUsername, null);
                if (failure.locked) {
                    return done(null, false, {
                        message: `Đăng nhập sai ${loginAttemptService.MAX_ATTEMPTS} lần trong 1 phút. Vui lòng đợi ${failure.remainingText} rồi thử lại.`
                    });
                }
                return done(null, false, {
                    message: `Tài khoản không tồn tại hoặc sai thông tin đăng nhập. (Còn ${failure.remainingAttempts} lần thử)`
                });
            }

            if (user.status && user.status !== 'active') {
                return done(null, false, {
                    message: 'Tài khoản của bạn đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.'
                });
            }

            const isMatch = await bcrypt.compare(rawPassword, user.password || '');
            if (!isMatch) {
                const failure = await loginAttemptService.recordFailure(cleanUsername, user);
                if (failure.locked) {
                    return done(null, false, {
                        message: `Tài khoản "${cleanUsername}" đã đăng nhập sai ${loginAttemptService.MAX_ATTEMPTS} lần trong 1 phút và bị khóa trong ${failure.remainingText}.`
                    });
                }
                return done(null, false, {
                    message: `Sai mật khẩu. Bạn còn ${failure.remainingAttempts} lần thử trong 1 phút trước khi tài khoản bị khóa 10 phút.`
                });
            }

            // Đăng nhập thành công -> xóa bộ đếm sai
            await loginAttemptService.reset(cleanUsername, user);

            const safeUser = user.toJSON();
            delete safeUser.password;
            return done(null, safeUser);
        } catch (err) {
            return done(err);
        }
    }));
};
