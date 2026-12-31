'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const CONFIG_PATH = path.join(__dirname, '..', 'config', 'upload-storage.json');

function getDefaultUploadRoot() {
    return path.resolve(process.cwd(), 'uploads');
}

function normalizeRoot(value) {
    return value ? path.resolve(value) : getDefaultUploadRoot();
}

function readConfig() {
    let config;
    try {
        config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    } catch (error) {
        if (error.code === 'ENOENT') return { uploadRoot: '', previousUploadRoots: [] };
        throw error;
    }

    if (!config || typeof config !== 'object' ||
        (config.uploadRoot !== '' && (typeof config.uploadRoot !== 'string' || !path.isAbsolute(config.uploadRoot))) ||
        !Array.isArray(config.previousUploadRoots) ||
        config.previousUploadRoots.some((root) => typeof root !== 'string' || !path.isAbsolute(root))) {
        throw new Error('Cấu hình thư mục tải lên không hợp lệ.');
    }
    return config;
}

function samePath(left, right) {
    const normalizedLeft = path.resolve(left);
    const normalizedRight = path.resolve(right);
    return process.platform === 'win32'
        ? normalizedLeft.toLowerCase() === normalizedRight.toLowerCase()
        : normalizedLeft === normalizedRight;
}

function getUploadRootDir() {
    return normalizeRoot(readConfig().uploadRoot);
}

function getUploadRootDirs() {
    const config = readConfig();
    const roots = [
        normalizeRoot(config.uploadRoot),
        ...config.previousUploadRoots.map((root) => path.resolve(root)),
        getDefaultUploadRoot()
    ];
    return roots.filter((root, index) => roots.findIndex((candidate) => samePath(candidate, root)) === index);
}

function getUploadDirectory(...segments) {
    return path.join(getUploadRootDir(), ...segments);
}

function isWithinRoot(candidatePath, rootPath) {
    const relativePath = path.relative(rootPath, candidatePath);
    return relativePath !== '..' &&
        !relativePath.startsWith(`..${path.sep}`) &&
        !path.isAbsolute(relativePath);
}

function toStoredPath(absolutePath) {
    const root = getUploadRootDir();
    const relativePath = path.relative(root, path.resolve(absolutePath));
    if (!relativePath || !isWithinRoot(path.resolve(absolutePath), root)) {
        throw new Error('Tệp tải lên nằm ngoài thư mục lưu trữ đã cấu hình.');
    }
    return `uploads/${relativePath.split(path.sep).join('/')}`;
}

function resolveStoredPath(storedPath) {
    if (path.isAbsolute(storedPath)) return path.resolve(storedPath);

    const normalized = String(storedPath || '').replace(/\\/g, '/');
    if (!normalized.startsWith('uploads/')) {
        return path.resolve(process.cwd(), storedPath);
    }

    const relativePath = normalized.slice('uploads/'.length).split('/').join(path.sep);
    const roots = getUploadRootDirs();
    const candidates = roots.map((root) => path.resolve(root, relativePath));
    const invalidCandidate = candidates.some((candidate, index) => !isWithinRoot(candidate, roots[index]));
    if (invalidCandidate) throw new Error('Đường dẫn tệp lưu trữ không hợp lệ.');

    return candidates.find((candidate) => fs.existsSync(candidate)) || candidates[0];
}

function verifyWritableDirectory(directory) {
    fs.mkdirSync(directory, { recursive: true });
    const probePath = path.join(directory, `.medcen-upload-test-${crypto.randomUUID()}`);
    fs.writeFileSync(probePath, '');
    fs.unlinkSync(probePath);
}

function writeConfig(config) {
    const tempPath = `${CONFIG_PATH}.${process.pid}.${crypto.randomUUID()}.tmp`;
    try {
        fs.writeFileSync(tempPath, `${JSON.stringify(config, null, 2)}\n`, { encoding: 'utf8' });
        fs.renameSync(tempPath, CONFIG_PATH);
    } catch (error) {
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
        throw error;
    }
}

function saveUploadRoot(inputPath) {
    if (typeof inputPath !== 'string') {
        throw new Error('Vui lòng nhập đường dẫn thư mục tải lên.');
    }

    const requestedPath = inputPath.trim();
    const currentConfig = readConfig();
    const currentRoot = normalizeRoot(currentConfig.uploadRoot);
    if (requestedPath && !path.isAbsolute(requestedPath)) {
        throw new Error('Vui lòng nhập đường dẫn tuyệt đối trên máy chủ.');
    }
    const nextRoot = requestedPath ? path.resolve(requestedPath) : getDefaultUploadRoot();

    verifyWritableDirectory(nextRoot);

    const previousUploadRoots = currentConfig.previousUploadRoots
        .map((root) => path.resolve(root))
        .filter((root) => !samePath(root, nextRoot));
    if (!samePath(currentRoot, nextRoot)) previousUploadRoots.unshift(currentRoot);

    writeConfig({
        uploadRoot: requestedPath ? nextRoot : '',
        previousUploadRoots: previousUploadRoots.filter(
            (root, index) => previousUploadRoots.findIndex((candidate) => samePath(candidate, root)) === index
        )
    });

    return nextRoot;
}

module.exports = {
    getDefaultUploadRoot,
    getUploadRootDir,
    getUploadRootDirs,
    getUploadDirectory,
    toStoredPath,
    resolveStoredPath,
    saveUploadRoot
};
