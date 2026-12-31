(function () {
    'use strict';

    const root = document.querySelector('[data-qc-screen]');
    if (!root) return;

    const apiRoot = '/api/qc';
    const screen = root.dataset.qcScreen;
    const csrf = root.dataset.csrf;
    const canCreate = root.dataset.canCreate === 'true';
    const canUpdate = root.dataset.canUpdate === 'true';
    const fileFields = ['fileChungTu1', 'fileChungTu2', 'fileChungTu3', 'fileChungTu4', 'fileChungTu5'];
    const localNow = new Date();
    const today = `${localNow.getFullYear()}-${String(localNow.getMonth() + 1).padStart(2, '0')}-${String(localNow.getDate()).padStart(2, '0')}`;
    const params = new URLSearchParams(window.location.search);
    let stockItems = [];
    let chemicalItems = [];
    let packageItems = [];
    let loadedVoucher = null;

    function showMessage(message, type) {
        const node = document.getElementById('qc-message');
        if (!node) return;
        node.textContent = message;
        node.className = `alert alert-${type || 'info'}`;
        node.hidden = false;
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    async function request(url, options) {
        const opts = options || {};
        opts.headers = Object.assign({ Accept: 'application/json' }, opts.headers || {});
        if (opts.body && !(opts.body instanceof FormData)) {
            opts.headers['Content-Type'] = 'application/json';
        }
        if (opts.method && opts.method !== 'GET') opts.headers['X-CSRF-Token'] = csrf;
        const response = await fetch(url, opts);
        let payload;
        try {
            payload = await response.json();
        } catch {
            throw new Error(`Máy chủ trả về phản hồi không hợp lệ (HTTP ${response.status}).`);
        }
        if (!response.ok || !payload.success) {
            throw new Error(payload.message || `Yêu cầu thất bại (HTTP ${response.status}).`);
        }
        return payload.data;
    }

    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (text !== undefined && text !== null) node.textContent = text;
        if (className) node.className = className;
        return node;
    }

    function setValue(form, name, value) {
        const input = form.elements.namedItem(name);
        if (input) input.value = value || '';
    }

    function escapeText(value) {
        return value === undefined || value === null || value === '' ? '-' : String(value);
    }

    function appendWordWrappedText(node, value, wordLimit) {
        const words = escapeText(value).trim().split(/\s+/);
        for (let index = 0; index < words.length; index += wordLimit) {
            if (index > 0) node.appendChild(document.createElement('br'));
            node.appendChild(document.createTextNode(words.slice(index, index + wordLimit).join(' ')));
        }
    }

    function stockDocuments(record) {
        return [
            ...(record.chiTietNhap || []).flatMap((detail) => fileFields
                .filter((field) => detail[field])
                .map((field) => ({
                    file: detail[field],
                    label: `Nhập ${detail.phieuNhap && detail.phieuNhap.soPhieu || ''} · ${field.slice(-1)}`
                }))),
            ...(record.chiTietXuat || []).flatMap((detail) => fileFields
                .filter((field) => detail[field])
                .map((field) => ({
                    file: detail[field],
                    label: `Xuất ${detail.phieuXuat && detail.phieuXuat.soPhieu || ''} · ${field.slice(-1)}`
                })))
        ];
    }

    async function loadStock() {
        stockItems = await loadAllPages(`${apiRoot}/kho-hoachat`);
        return stockItems;
    }

    async function loadAllPages(url) {
        const first = await request(`${url}?limit=100&page=1`);
        const items = first.items || [];
        for (let page = 2; page <= first.pagination.totalPages; page += 1) {
            const result = await request(`${url}?limit=100&page=${page}`);
            items.push(...result.items);
        }
        return items;
    }

    async function loadCatalogs() {
        const [chemicals, packages] = await Promise.all([
            loadAllPages(`${apiRoot}/danh-muc/hoa-chat`),
            loadAllPages(`${apiRoot}/danh-muc/quy-cach`)
        ]);
        chemicalItems = chemicals;
        packageItems = packages;
        const suggestions = document.getElementById('qc-quy-cach-options');
        if (suggestions) {
            suggestions.replaceChildren();
            packageItems.forEach((item) => {
                const option = element('option');
                option.value = item.tenQuyCach;
                suggestions.appendChild(option);
            });
        }
        return chemicals;
    }

    function addStockRow(record) {
        const tr = document.createElement('tr');
        const fields = [
            record.id, record.tenHoaChat, record.congThucHoaHoc, record.maSoTheKho,
            record.casCode, record.soLo, record.soKiemSoat, record.maHoaChat,
            record.nsx, record.donViTinh, record.quyCach, record.hanDung, record.ngayNhan,
            record.soLuongNhapKho, record.tonKho, record.ngayMoNap, record.phanLoai,
            record.viTriLuuTru, record.ghiChu, record.nguoiChinhSuaCuoi
        ];
        fields.forEach((value, index) => {
            const cell = document.createElement('td');
            const hyphenatedToken = typeof value === 'string' && /^[^\s-]+(?:-[^\s-]+)+$/.test(value);
            if ([0, 2, 3, 4, 5, 6, 7, 9, 11, 12, 13, 14, 15].includes(index) || hyphenatedToken) {
                cell.classList.add('qc-stock-no-break', 'text-nowrap');
                cell.textContent = escapeText(value);
            } else {
                appendWordWrappedText(cell, value, 30);
            }
            tr.appendChild(cell);
        });

        const statusCell = element('td');
        const badge = element('span', Number(record.tonKho) > 0 ? 'Còn tồn' : 'Hết tồn',
            Number(record.tonKho) > 0 ? 'badge bg-success-lt' : 'badge bg-danger-lt');
        statusCell.appendChild(badge);
        if (record.hanDung) {
            const expiry = new Date(`${record.hanDung}T00:00:00`);
            if (!Number.isNaN(expiry.getTime()) && expiry < new Date(`${today}T00:00:00`)) {
                statusCell.appendChild(element('span', ' Hết hạn', 'badge bg-danger ms-1'));
            } else {
                const cutoff = new Date();
                cutoff.setDate(cutoff.getDate() + 90);
                if (!Number.isNaN(expiry.getTime()) && expiry <= cutoff) {
                    statusCell.appendChild(element('span', ' Sắp hết hạn', 'badge bg-warning-lt ms-1'));
                }
            }
        }
        tr.appendChild(statusCell);

        const docs = element('td');
        stockDocuments(record).forEach((document) => {
            const link = element('a', document.label, 'btn btn-sm btn-outline-secondary me-1 mb-1');
            link.href = `/api/qc/chung-tu?path=${encodeURIComponent(document.file)}`;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.title = document.file;
            docs.appendChild(link);
        });
        tr.appendChild(docs);

        return tr;
    }

    async function renderStock(page) {
        const query = new URLSearchParams(new FormData(document.getElementById('stock-filter')));
        query.set('page', String(page || 1));
        const result = await request(`${apiRoot}/kho-hoachat?${query.toString()}`);
        const body = document.getElementById('stock-rows');
        body.replaceChildren();
        if (!result.items.length) {
            const row = element('tr');
            const cell = element('td', 'Không có dữ liệu phù hợp.', 'text-center text-muted py-4');
            cell.colSpan = 22;
            row.appendChild(cell);
            body.appendChild(row);
        } else {
            result.items.forEach((record) => body.appendChild(addStockRow(record)));
        }
        const pageInfo = document.getElementById('stock-page-info');
        pageInfo.textContent = `Trang ${result.pagination.page} / ${Math.max(result.pagination.totalPages, 1)} · ${result.pagination.total} hóa chất`;
        document.getElementById('stock-prev').disabled = result.pagination.page <= 1;
        document.getElementById('stock-next').disabled = result.pagination.page >= result.pagination.totalPages;
        document.getElementById('stock-prev').dataset.page = String(result.pagination.page - 1);
        document.getElementById('stock-next').dataset.page = String(result.pagination.page + 1);
    }

    function initStockScreen() {
        const filter = document.getElementById('stock-filter');
        document.getElementById('stock-filter').addEventListener('submit', (event) => {
            event.preventDefault();
            renderStock(1).catch((error) => showMessage(error.message, 'danger'));
        });
        filter.addEventListener('reset', () => {
            setTimeout(() => renderStock(1).catch((error) => showMessage(error.message, 'danger')), 0);
        });
        document.getElementById('stock-export').addEventListener('click', async () => {
            const query = new URLSearchParams(new FormData(filter));
            [...query.entries()].forEach(([key, value]) => {
                if (!value) query.delete(key);
            });
            try {
                const response = await fetch(`${apiRoot}/kho-hoachat/export${query.toString() ? `?${query}` : ''}`, {
                    headers: { Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
                });
                const contentType = response.headers.get('content-type') || '';
                if (!response.ok || !contentType.includes('spreadsheetml')) {
                    const text = await response.text();
                    let message = `Không thể xuất Excel (HTTP ${response.status}).`;
                    try {
                        const payload = JSON.parse(text);
                        message = payload.message || message;
                    } catch {
                        if (text && response.ok) message = 'Máy chủ không trả về tệp Excel hợp lệ.';
                    }
                    throw new Error(message);
                }
                const blob = await response.blob();
                if (!blob.size) throw new Error('Tệp Excel xuất ra đang rỗng.');
                const disposition = response.headers.get('content-disposition') || '';
                const filename = /filename="([^"]+)"/i.exec(disposition);
                const link = document.createElement('a');
                const objectUrl = URL.createObjectURL(blob);
                link.href = objectUrl;
                link.download = filename ? filename[1] : 'qc-chemical-stock.xlsx';
                document.body.appendChild(link);
                link.click();
                link.remove();
                window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
            } catch (error) {
                showMessage(error.message, 'danger');
            }
        });
        document.getElementById('stock-prev').addEventListener('click', (event) => {
            renderStock(Number(event.currentTarget.dataset.page)).catch((error) => showMessage(error.message, 'danger'));
        });
        document.getElementById('stock-next').addEventListener('click', (event) => {
            renderStock(Number(event.currentTarget.dataset.page)).catch((error) => showMessage(error.message, 'danger'));
        });
        renderStock(1).catch((error) => showMessage(error.message, 'danger'));
    }

    function renderDetailDocuments(row, detail) {
        const container = row.querySelector('.qc-detail-documents');
        container.replaceChildren();
        const files = fileFields.map((field) => detail[field]).filter(Boolean);
        if (!files.length) {
            container.appendChild(element('span', 'Chưa có chứng từ', 'text-muted small'));
            return;
        }
        files.forEach((file, index) => {
            const link = element('a', `Tệp ${index + 1}: ${String(file).split('/').pop()}`, 'd-block small text-truncate');
            link.href = `/api/qc/chung-tu?path=${encodeURIComponent(file)}`;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.title = file;
            container.appendChild(link);
        });
    }

    function detailTemplate(type) {
        const row = document.createElement('tr');
        row.className = 'qc-detail-row';
        const chemCell = document.createElement('td');
        const chemicalId = element('input');
        chemicalId.type = 'hidden';
        chemicalId.name = 'danhMucHoaChatId';
        const chemicalName = element('input');
        chemicalName.type = 'hidden';
        chemicalName.name = 'tenHoaChat';
        let chemicalInput = null;
        let suggestions = null;
        let stockSelect = null;
        if (type === 'xuat') {
            stockSelect = element('select', null, 'form-select form-select-sm');
            stockSelect.name = 'hoatChatId';
            stockSelect.required = true;
            stockSelect.appendChild(new Option('Chọn hóa chất tồn kho', ''));
            stockItems.filter((stock) => Number(stock.tonKho) > 0).forEach((stock) => {
                stockSelect.appendChild(new Option(
                    `${stock.tenHoaChat} · ${stock.soLo || '(trống lô)'} · ${stock.quyCach || '(trống quy cách)'} · tồn ${stock.tonKho}`,
                    stock.id
                ));
            });
            chemCell.appendChild(stockSelect);
            chemCell.append(chemicalId, chemicalName);
        } else {
            const chemicalPicker = element('div', null, 'qc-chemical-picker');
            chemicalInput = element('input');
            chemicalInput.type = 'search';
            chemicalInput.className = 'form-control form-control-sm';
            chemicalInput.placeholder = 'Gõ tên hoạt chất...';
            chemicalInput.autocomplete = 'off';
            chemicalInput.required = true;
            chemicalInput.setAttribute('role', 'combobox');
            chemicalInput.setAttribute('aria-autocomplete', 'list');
            chemicalInput.setAttribute('aria-expanded', 'false');
            chemicalPicker.appendChild(chemicalInput);
            suggestions = element('div', null, 'qc-chemical-suggestions list-group shadow-sm');
            suggestions.hidden = true;
            chemicalPicker.appendChild(suggestions);
            chemCell.appendChild(chemicalPicker);
            chemCell.append(chemicalId, chemicalName);
        }
        row.appendChild(chemCell);

        const dataFields = [
            'maSoTheKho', 'casCode', 'congThucHoaHoc', 'maHoaChat',
            'soLo', 'quyCach', 'soKiemSoat', 'hanDung', 'donViTinh'
        ];
        if (type === 'nhap') dataFields.splice(dataFields.indexOf('donViTinh'), 0, 'ngayMoNap');
        if (type === 'nhap') dataFields.push('phanLoai');
        dataFields.forEach((field) => {
            const cell = document.createElement('td');
            const input = element('input');
            input.className = 'form-control form-control-sm';
            input.name = field;
            if (field === 'hanDung' || field === 'ngayMoNap') input.type = 'date';
            if (field === 'donViTinh') {
                input.placeholder = 'ĐVT';
                input.classList.add('qc-unit-input');
            }
            if (field === 'quyCach') input.setAttribute('list', 'qc-quy-cach-options');
            if (type === 'xuat') input.readOnly = true;
            cell.appendChild(input);
            row.appendChild(cell);
        });
        const quantityCell = document.createElement('td');
        const quantity = element('input');
        quantity.type = 'number';
        quantity.step = '0.0001';
        quantity.min = '0.0001';
        quantity.required = true;
        quantity.name = 'soLuong';
        quantity.className = 'form-control form-control-sm qc-quantity-input';
        quantityCell.className = 'qc-quantity-cell';
        quantityCell.appendChild(quantity);
        if (type === 'xuat') {
            quantityCell.appendChild(element('div', 'Chọn hóa chất tồn kho', 'qc-available-stock form-hint small mt-1'));
        }
        row.appendChild(quantityCell);

        if (type === 'nhap') {
            const price = element('input');
            price.type = 'hidden';
            price.name = 'donGia';
            price.value = '0';
            quantityCell.appendChild(price);
            const locationCell = document.createElement('td');
            const location = element('input');
            location.name = 'viTriLuuTru';
            location.className = 'form-control form-control-sm';
            locationCell.appendChild(location);
            row.appendChild(locationCell);
        } else {
            const location = element('input');
            location.type = 'hidden';
            location.name = 'viTriLuuTru';
            chemCell.appendChild(location);
            const openCell = document.createElement('td');
            const openedDate = element('input');
            openedDate.type = 'date';
            openedDate.name = 'ngayMoNap';
            openedDate.className = 'form-control form-control-sm';
            openedDate.readOnly = true;
            openCell.appendChild(openedDate);
            row.appendChild(openCell);
        }

        const noteCell = document.createElement('td');
        const note = element('input');
        note.name = 'ghiChu';
        note.className = 'form-control form-control-sm';
        noteCell.appendChild(note);
        row.appendChild(noteCell);
        if (type === 'nhap') {
            const filesCell = document.createElement('td');
            const documents = element('div', null, 'qc-detail-documents mb-2');
            filesCell.appendChild(documents);
            const fileSlots = element('div', null, 'qc-file-slots');
            for (let slot = 0; slot < 5; slot += 1) {
                const slotWrapper = element('label', null, 'qc-file-slot');
                slotWrapper.appendChild(element('span', `Tệp ${slot + 1}`, 'small text-muted'));
                const picker = element('input');
                picker.type = 'file';
                picker.accept = '.pdf,.jpg,.jpeg,.png,.xlsx,.xls';
                picker.className = 'form-control form-control-sm qc-detail-file';
                picker.dataset.fileSlot = String(slot);
                picker.title = `Chọn chứng từ ${slot + 1}`;
                slotWrapper.appendChild(picker);
                fileSlots.appendChild(slotWrapper);
            }
            filesCell.appendChild(fileSlots);
            row.appendChild(filesCell);
        }
        const removeCell = document.createElement('td');
        const removeButton = element('button', 'Xóa', 'btn btn-sm btn-outline-danger');
        removeButton.type = 'button';
        removeButton.addEventListener('click', () => {
            row.remove();
            updateStockWarnings();
        });
        removeCell.appendChild(removeButton);
        row.appendChild(removeCell);

        function selectChemical(chemical) {
            chemicalId.value = String(chemical.id);
            chemicalName.value = chemical.tenHoaChat;
            chemicalInput.value = chemical.tenHoaChat;
            chemicalInput.setCustomValidity('');
            suggestions.hidden = true;
            chemicalInput.setAttribute('aria-expanded', 'false');
            row.querySelector('[name="maSoTheKho"]').value = chemical.maSoTheKho || '';
            row.querySelector('[name="casCode"]').value = chemical.Cas || '';
            row.querySelector('[name="congThucHoaHoc"]').value = chemical.congThucHoaHoc || '';
            row.querySelector('[name="maHoaChat"]').value = chemical.Code || '';
        }

        if (type === 'xuat') {
            row.selectStock = (stock) => {
                const chemical = chemicalItems.find((item) => item.tenHoaChat === stock.tenHoaChat);
                chemicalId.value = chemical ? String(chemical.id) : '';
                chemicalName.value = stock.tenHoaChat || '';
                ['maSoTheKho', 'casCode', 'congThucHoaHoc', 'maHoaChat', 'soLo', 'quyCach', 'soKiemSoat', 'hanDung', 'donViTinh', 'viTriLuuTru', 'ngayMoNap']
                    .forEach((field) => {
                        const input = row.querySelector(`[name="${field}"]`);
                        if (input) input.value = stock[field] || '';
                    });
                row.querySelector('.qc-available-stock').textContent = `Tồn khả dụng: ${stock.tonKho || 0}`;
                updateStockWarnings();
            };
            stockSelect.addEventListener('change', () => {
                const stock = stockItems.find((item) => String(item.id) === stockSelect.value);
                if (stock) {
                    row.selectStock(stock);
                    return;
                }
                chemicalId.value = '';
                chemicalName.value = '';
                ['maSoTheKho', 'casCode', 'congThucHoaHoc', 'maHoaChat', 'soLo', 'quyCach', 'soKiemSoat', 'hanDung', 'donViTinh', 'viTriLuuTru', 'ngayMoNap']
                    .forEach((field) => {
                        const input = row.querySelector(`[name="${field}"]`);
                        if (input) input.value = '';
                    });
                row.querySelector('.qc-available-stock').textContent = 'Chọn hóa chất tồn kho';
                updateStockWarnings();
            });
        } else {
            row.selectChemical = selectChemical;
            chemicalInput.addEventListener('input', () => {
                chemicalId.value = '';
                chemicalName.value = '';
                const query = chemicalInput.value.trim().toLocaleLowerCase('vi');
                suggestions.replaceChildren();
                if (!query) {
                    chemicalInput.setCustomValidity('');
                    suggestions.hidden = true;
                    chemicalInput.setAttribute('aria-expanded', 'false');
                    return;
                }
                const matches = chemicalItems.filter((item) =>
                    String(item.tenHoaChat || '').toLocaleLowerCase('vi').startsWith(query)
                );
                chemicalInput.setCustomValidity('Hãy chọn đúng hoạt chất trong danh sách gợi ý.');
                matches.forEach((chemical) => {
                    const option = element('button', null, 'list-group-item list-group-item-action py-2');
                    option.type = 'button';
                    option.appendChild(element('span', chemical.tenHoaChat, 'd-block fw-semibold'));
                    const extra = [chemical.maSoTheKho, chemical.Cas, chemical.Code].filter(Boolean).join(' · ');
                    if (extra) option.appendChild(element('small', extra, 'd-block text-muted'));
                    option.addEventListener('mousedown', (event) => event.preventDefault());
                    option.addEventListener('click', () => selectChemical(chemical));
                    suggestions.appendChild(option);
                });
                if (!matches.length) suggestions.appendChild(element('div', 'Không tìm thấy hoạt chất phù hợp.', 'list-group-item small text-muted'));
                suggestions.hidden = false;
                chemicalInput.setAttribute('aria-expanded', 'true');
            });
            chemicalInput.addEventListener('blur', () => {
                window.setTimeout(() => {
                    suggestions.hidden = true;
                    chemicalInput.setAttribute('aria-expanded', 'false');
                }, 120);
            });
        }
        row.addEventListener('input', (event) => {
            updateStockWarnings();
        });
        return row;
    }

    function addDetail(type, data) {
        const row = detailTemplate(type);
        document.getElementById('details-body').appendChild(row);
        if (data) {
            if (data.id) row.dataset.detailId = String(data.id);
            if (type === 'xuat') {
                const stockId = String(data.hoatChatId || (data.hoatChat && data.hoatChat.id) || '');
                const stock = stockItems.find((item) => String(item.id) === stockId);
                const stockSelect = row.querySelector('[name="hoatChatId"]');
                if (stock && ![...stockSelect.options].some((option) => option.value === stockId)) {
                    stockSelect.appendChild(new Option(
                        `${stock.tenHoaChat} · ${stock.soLo || '(trống lô)'} · ${stock.quyCach || '(trống quy cách)'} · tồn ${stock.tonKho || 0}`,
                        stock.id
                    ));
                }
                if (stock) {
                    stockSelect.value = stockId;
                    row.selectStock(stock);
                }
                for (const field of ['soLuong', 'ghiChu']) {
                    const input = row.querySelector(`[name="${field}"]`);
                    if (input && data[field] !== null && data[field] !== undefined) input.value = data[field];
                }
            } else {
                const name = data.tenHoaChat || (data.hoatChat && data.hoatChat.tenHoaChat) || '';
                const maSoTheKho = data.maSoTheKho || (data.hoatChat && data.hoatChat.maSoTheKho);
                const chemical = chemicalItems.find((item) =>
                    item.tenHoaChat === name && (!maSoTheKho || item.maSoTheKho === maSoTheKho)
                ) || chemicalItems.find((item) => item.tenHoaChat === name);
                if (chemical) row.selectChemical(chemical);
                Object.keys(data).forEach((name) => {
                    const input = row.querySelector(`[name="${name}"]`);
                    if (input && data[name] !== null && data[name] !== undefined) input.value = data[name];
                });
                renderDetailDocuments(row, data);
            }
            updateStockWarnings();
        }
        return row;
    }

    function updateStockWarnings() {
        if (screen !== 'phieu-xuat') return;
        const totals = new Map();
        document.querySelectorAll('.qc-detail-row').forEach((row) => {
            const id = Number(row.querySelector('[name="hoatChatId"]').value);
            if (id) totals.set(id, (totals.get(id) || 0) + (Number(row.querySelector('[name="soLuong"]').value) || 0));
        });
        document.querySelectorAll('.qc-detail-row').forEach((row) => {
            const id = Number(row.querySelector('[name="hoatChatId"]').value);
            const stock = stockItems.find((item) => item.id === id);
            const warning = row.querySelector('.qc-available-stock');
            if (!stock || !warning) return;
            const requested = totals.get(id) || 0;
            const available = Number(stock.tonKho) || 0;
            warning.classList.toggle('text-danger', requested > available);
            warning.classList.toggle('fw-bold', requested > available);
            warning.textContent = `Tồn ${available} · phiếu ${requested}${requested > available ? ' · VƯỢT TỒN' : ''}`;
        });
    }

    async function saveVoucher(type, postAfterSave) {
        const form = document.getElementById('voucher-form');
        if (!form.reportValidity()) return;
        const rows = [...document.querySelectorAll('.qc-detail-row')];
        if (!rows.length) throw new Error('Phiếu phải có ít nhất một dòng chi tiết.');
        const details = rows.map((row) => {
            const detail = row.dataset.detailId ? { id: row.dataset.detailId } : {};
            row.querySelectorAll('[name]').forEach((input) => { detail[input.name] = input.value; });
            return detail;
        });
        const data = new FormData(form);
        data.set('chiTiet', JSON.stringify(details));
        rows.forEach((row, detailIndex) => {
            row.querySelectorAll('.qc-detail-file').forEach((picker) => {
                if (picker.files && picker.files[0]) {
                    data.append(`detailFiles[${detailIndex}][${picker.dataset.fileSlot}]`, picker.files[0]);
                }
            });
        });
        const id = params.get('id');
        const endpoint = `${apiRoot}/phieu-${type === 'nhap' ? 'nhap' : 'xuat'}`;
        const saved = await request(id ? `${endpoint}/${encodeURIComponent(id)}` : endpoint, {
            method: id ? 'PUT' : 'POST',
            body: data
        });
        loadedVoucher = saved;
        if (postAfterSave) {
            await request(`${endpoint}/${saved.id}/post`, { method: 'POST', body: JSON.stringify({ chiTiet: details }) });
            showMessage('Đã lưu và ghi sổ phiếu. Tồn kho đã được cập nhật.', 'success');
            window.location.search = `?id=${encodeURIComponent(saved.id)}`;
            return;
        }
        showMessage(`Đã lưu phiếu ${saved.soPhieu} ở trạng thái DRAFT.`, 'success');
        if (!id) window.history.replaceState({}, '', `${window.location.pathname}?id=${encodeURIComponent(saved.id)}`);
        await loadVoucher(type, saved.id);
    }

    async function loadVoucher(type, id) {
        const endpoint = `${apiRoot}/phieu-${type === 'nhap' ? 'nhap' : 'xuat'}/${encodeURIComponent(id)}`;
        const voucher = await request(endpoint);
        loadedVoucher = voucher;
        const form = document.getElementById('voucher-form');
        Object.keys(voucher).forEach((field) => setValue(form, field, voucher[field]));
        document.getElementById('voucher-status').textContent = `Trạng thái: ${voucher.trangThai}`;
        document.getElementById('details-body').replaceChildren();
        (voucher.chiTiet || []).forEach((detail) => addDetail(type, detail.toJSON ? detail.toJSON() : detail));
        const locked = voucher.trangThai !== 'DRAFT' || !canUpdate;
        if (locked) form.querySelectorAll('.qc-file-slots').forEach((slots) => { slots.hidden = true; });
        form.querySelectorAll('input, select, textarea, button').forEach((input) => {
            if (input.id !== 'cancel-voucher') input.disabled = locked;
        });
        document.getElementById('save-draft').disabled = locked;
        document.getElementById('save-post').disabled = locked;
        document.getElementById('cancel-voucher').hidden = voucher.trangThai === 'CANCELLED' || !canUpdate;
        document.getElementById('cancel-voucher').disabled = voucher.trangThai === 'CANCELLED' || !canUpdate;
    }

    function initVoucherScreen(type) {
        const form = document.getElementById('voucher-form');
        const editing = Boolean(params.get('id'));
        const canSave = editing ? canUpdate : canCreate;
        document.getElementById('save-draft').disabled = !canSave;
        document.getElementById('save-post').disabled = editing ? !canUpdate : !(canCreate && canUpdate);
        document.getElementById('cancel-voucher').hidden = !canUpdate;
        setValue(form, type === 'nhap' ? 'ngayNhap' : 'ngayXuat', today);
        document.getElementById('add-detail').addEventListener('click', () => addDetail(type));
        document.getElementById('save-draft').addEventListener('click', () => {
            saveVoucher(type, false).catch((error) => showMessage(error.message, 'danger'));
        });
        document.getElementById('save-post').addEventListener('click', () => {
            saveVoucher(type, true).catch((error) => showMessage(error.message, 'danger'));
        });
        document.getElementById('cancel-voucher').addEventListener('click', async () => {
            if (!loadedVoucher || !window.confirm('Hủy phiếu này? Nếu đã ghi sổ, tồn kho sẽ được hoàn tác.')) return;
            try {
                const endpoint = `${apiRoot}/phieu-${type === 'nhap' ? 'nhap' : 'xuat'}/${loadedVoucher.id}/cancel`;
                await request(endpoint, { method: 'POST', body: JSON.stringify({}) });
                showMessage('Đã hủy phiếu; tồn kho đã được hoàn tác nếu phiếu đã ghi sổ.', 'success');
                await loadVoucher(type, loadedVoucher.id);
            } catch (error) {
                showMessage(error.message, 'danger');
            }
        });
        form.addEventListener('submit', (event) => event.preventDefault());

        Promise.all([loadStock(), loadCatalogs()])
            .then(async () => {
                const id = params.get('id');
                if (id) {
                    await loadVoucher(type, id);
                } else {
                    const stockId = params.get('hoatChatId');
                    const defaultDate = today;
                    setValue(form, type === 'nhap' ? 'ngayNhap' : 'ngayXuat', defaultDate);
                    if (stockId) addDetail(type, { hoatChatId: stockId, soLuong: '' });
                    else addDetail(type);
                }
            })
            .catch((error) => showMessage(error.message, 'danger'));
    }

    function initVoucherManagement(type) {
        const filter = document.getElementById('voucher-filter');
        const body = document.getElementById('voucher-rows');
        const pageInfo = document.getElementById('voucher-page-info');
        const dateField = type === 'nhap' ? 'ngayNhap' : 'ngayXuat';
        const endpoint = `${apiRoot}/phieu-${type}`;
        const formPath = `/qc/phieu-${type}/tao`;
        let currentPage = 1;

        async function render(page) {
            currentPage = page;
            const query = new URLSearchParams(new FormData(filter));
            query.set('page', String(page));
            query.set('limit', '25');
            const result = await request(`${endpoint}?${query}`);
            body.replaceChildren();
            if (!result.items.length) {
                const row = element('tr');
                const cell = element('td', 'Không có phiếu phù hợp.', 'text-center text-muted py-4');
                cell.colSpan = type === 'nhap' ? 6 : 7;
                row.appendChild(cell);
                body.appendChild(row);
            } else {
                result.items.forEach((voucher) => {
                    const row = document.createElement('tr');
                    row.appendChild(element('td', escapeText(voucher.soPhieu)));
                    row.appendChild(element('td', String(voucher[dateField] || '').slice(0, 10)));
                    if (type === 'nhap') {
                        row.appendChild(element('td', escapeText(voucher.nhaCungCap)));
                        row.appendChild(element('td', escapeText(voucher.nguoiNhan)));
                    } else {
                        row.appendChild(element('td', escapeText(voucher.loaiXuat)));
                        row.appendChild(element('td', escapeText(voucher.boPhanNhan)));
                        row.appendChild(element('td', escapeText(voucher.nguoiNhan)));
                    }
                    const statusClass = voucher.trangThai === 'POSTED'
                        ? 'badge bg-success-lt'
                        : (voucher.trangThai === 'CANCELLED' ? 'badge bg-danger-lt' : 'badge bg-warning-lt');
                    row.appendChild(element('td', escapeText(voucher.trangThai), statusClass));
                    const action = document.createElement('td');
                    const link = element('a', voucher.trangThai === 'DRAFT' ? 'Mở / sửa' : 'Xem', 'btn btn-sm btn-outline-primary');
                    link.href = `${formPath}?id=${encodeURIComponent(voucher.id)}`;
                    action.appendChild(link);
                    row.appendChild(action);
                    body.appendChild(row);
                });
            }
            const pagination = result.pagination;
            pageInfo.textContent = `Trang ${pagination.page} / ${Math.max(pagination.totalPages, 1)} · ${pagination.total} phiếu`;
            document.getElementById('voucher-prev').disabled = pagination.page <= 1;
            document.getElementById('voucher-next').disabled = pagination.page >= pagination.totalPages;
        }

        filter.addEventListener('submit', (event) => {
            event.preventDefault();
            render(1).catch((error) => showMessage(error.message, 'danger'));
        });
        filter.addEventListener('reset', () => {
            setTimeout(() => render(1).catch((error) => showMessage(error.message, 'danger')), 0);
        });
        document.getElementById('voucher-prev').addEventListener('click', () => {
            render(Math.max(1, currentPage - 1)).catch((error) => showMessage(error.message, 'danger'));
        });
        document.getElementById('voucher-next').addEventListener('click', () => {
            render(currentPage + 1).catch((error) => showMessage(error.message, 'danger'));
        });
        render(1).catch((error) => showMessage(error.message, 'danger'));
    }

    if (screen === 'kho-hoachat') initStockScreen();
    if (screen === 'phieu-nhap') initVoucherScreen('nhap');
    if (screen === 'phieu-xuat') initVoucherScreen('xuat');
    if (screen === 'quan-ly-phieu-nhap') initVoucherManagement('nhap');
    if (screen === 'quan-ly-phieu-xuat') initVoucherManagement('xuat');
})();
