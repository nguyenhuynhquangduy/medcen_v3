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
            record.nsx, record.quyCach, record.hanDung, record.ngayNhan,
            record.soLuongNhapKho, record.tonKho, record.ngayMoNap, record.phanLoai,
            record.viTriLuuTru, record.ghiChu, record.nguoiChinhSuaCuoi
        ];
        fields.forEach((value) => tr.appendChild(element('td', escapeText(value))));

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

        const actions = element('td', null, 'text-nowrap');
        if (canCreate && canUpdate) {
            ['nhap', 'xuat'].forEach((type) => {
                const label = type === 'nhap' ? 'Nhập' : 'Xuất';
                const button = element('button', label, `btn btn-sm ${type === 'nhap' ? 'btn-primary' : 'btn-outline-primary'} me-1`);
                button.type = 'button';
                button.dataset.quickType = type;
                button.dataset.stockId = record.id;
                button.addEventListener('click', () => openQuickOperation(type, record.id));
                actions.appendChild(button);
            });
        } else {
            actions.appendChild(element('span', 'Chỉ xem', 'text-muted small'));
        }
        tr.appendChild(actions);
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
        document.getElementById('stock-filter').addEventListener('submit', (event) => {
            event.preventDefault();
            renderStock(1).catch((error) => showMessage(error.message, 'danger'));
        });
        document.getElementById('stock-filter').addEventListener('reset', () => {
            setTimeout(() => renderStock(1).catch((error) => showMessage(error.message, 'danger')), 0);
        });
        document.getElementById('quick-operation-form').addEventListener('submit', async (event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            const type = formData.get('quickType');
            const stockId = Number(formData.get('stockId'));
            const stock = stockItems.find((item) => item.id === stockId);
            const quantity = Number(formData.get('quantity'));
            if (!stock || !Number.isFinite(quantity) || quantity <= 0) {
                showMessage('Chọn hóa chất và nhập số lượng lớn hơn 0.', 'danger');
                return;
            }
            const isInbound = type === 'nhap';
            const chemical = chemicalItems.find((item) => item.tenHoaChat === stock.tenHoaChat);
            if (!chemical) {
                showMessage(`Hoạt chất "${stock.tenHoaChat}" chưa có trong danh mục hóa chất.`, 'danger');
                return;
            }
            const date = formData.get('date');
            const voucherData = {
                soPhieu: formData.get('number'),
                [isInbound ? 'ngayNhap' : 'ngayXuat']: date,
                ...(isInbound ? {} : { loaiXuat: 'THU_NGHIEM' }),
                chiTiet: [{
                    danhMucHoaChatId: chemical.id,
                    tenHoaChat: chemical.tenHoaChat,
                    ...(isInbound ? {} : { hoatChatId: stock.id }),
                    maSoTheKho: stock.maSoTheKho,
                    casCode: stock.casCode,
                    congThucHoaHoc: chemical.congThucHoaHoc,
                    maHoaChat: chemical.Code,
                    soLo: stock.soLo || '',
                    quyCach: stock.quyCach || '',
                    soKiemSoat: stock.soKiemSoat,
                    hanDung: stock.hanDung,
                    donViTinh: formData.get('unit'),
                    soLuong: quantity,
                    ...(isInbound ? {
                        donGia: 0,
                        viTriLuuTru: stock.viTriLuuTru
                    } : {
                        ngayMoNap: formData.get('ngayMoNap')
                    })
                }]
            };
            const path = isInbound ? 'nhap' : 'xuat';
            const endpoint = `${apiRoot}/phieu-${path}`;
            try {
                const voucher = await request(endpoint, { method: 'POST', body: JSON.stringify(voucherData) });
                await request(`${endpoint}/${voucher.id}/post`, {
                    method: 'POST',
                    body: JSON.stringify({ chiTiet: voucherData.chiTiet })
                });
                bootstrap.Modal.getOrCreateInstance(document.getElementById('quick-operation-modal')).hide();
                event.currentTarget.reset();
                showMessage(`Đã ghi sổ phiếu ${voucher.soPhieu}.`, 'success');
                await renderStock(1);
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
        Promise.all([loadStock(), loadCatalogs(), renderStock(1)])
            .catch((error) => showMessage(error.message, 'danger'));
    }

    function openQuickOperation(type, stockId) {
        const form = document.getElementById('quick-operation-form');
        const stock = stockItems.find((item) => item.id === Number(stockId));
        if (!stock) return;
        form.elements.namedItem('quickType').value = type;
        form.elements.namedItem('stockId').value = stock.id;
        form.elements.namedItem('number').value = '';
        form.elements.namedItem('date').value = today;
        form.elements.namedItem('unit').value = '';
        form.elements.namedItem('quantity').value = '';
        document.getElementById('quick-operation-title').textContent =
            `${type === 'nhap' ? 'Nhập nhanh' : 'Xuất nhanh'}: ${stock.tenHoaChat} · ${stock.soLo || 'Chưa có lô'}`;
        document.getElementById('quick-stock-available').textContent = `Tồn khả dụng: ${stock.tonKho || 0}`;
        document.getElementById('quick-open-date-field').hidden = type !== 'xuat';
        bootstrap.Modal.getOrCreateInstance(document.getElementById('quick-operation-modal')).show();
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
        const chemicalPicker = element('div', null, 'qc-chemical-picker');
        const chemicalInput = element('input');
        chemicalInput.type = 'search';
        chemicalInput.className = 'form-control form-control-sm';
        chemicalInput.placeholder = 'Gõ tên hoạt chất...';
        chemicalInput.autocomplete = 'off';
        chemicalInput.required = true;
        chemicalInput.setAttribute('role', 'combobox');
        chemicalInput.setAttribute('aria-autocomplete', 'list');
        chemicalInput.setAttribute('aria-expanded', 'false');
        chemicalPicker.appendChild(chemicalInput);
        const suggestions = element('div', null, 'qc-chemical-suggestions list-group shadow-sm');
        suggestions.hidden = true;
        chemicalPicker.appendChild(suggestions);
        chemCell.appendChild(chemicalPicker);
        const chemicalId = element('input');
        chemicalId.type = 'hidden';
        chemicalId.name = 'danhMucHoaChatId';
        chemCell.appendChild(chemicalId);
        const chemicalName = element('input');
        chemicalName.type = 'hidden';
        chemicalName.name = 'tenHoaChat';
        chemCell.appendChild(chemicalName);

        let batchSelect = null;
        if (type === 'xuat') {
            batchSelect = element('select', null, 'form-select form-select-sm');
            batchSelect.name = 'hoatChatId';
            batchSelect.required = true;
            batchSelect.appendChild(new Option('Chọn lô còn tồn', ''));
            chemCell.appendChild(batchSelect);
        }
        row.appendChild(chemCell);

        const dataFields = [
            'maSoTheKho', 'casCode', 'congThucHoaHoc', 'maHoaChat',
            'soLo', 'quyCach', 'soKiemSoat', 'hanDung', 'donViTinh'
        ];
        dataFields.forEach((field) => {
            const cell = document.createElement('td');
            const input = element('input');
            input.className = 'form-control form-control-sm';
            input.name = field;
            if (field === 'hanDung') input.type = 'date';
            if (field === 'donViTinh') input.placeholder = 'ĐVT';
            if (field === 'quyCach') input.setAttribute('list', 'qc-quy-cach-options');
            if (type === 'xuat' && (field === 'soLo' || field === 'quyCach')) input.readOnly = true;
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
        quantity.className = 'form-control form-control-sm';
        quantityCell.appendChild(quantity);
        row.appendChild(quantityCell);

        if (type === 'nhap') {
            const priceCell = document.createElement('td');
            const price = element('input');
            price.type = 'number';
            price.min = '0';
            price.step = '0.0001';
            price.name = 'donGia';
            price.className = 'form-control form-control-sm';
            price.value = '0';
            priceCell.appendChild(price);
            row.appendChild(priceCell);
            const totalCell = element('td', '0');
            totalCell.className = 'qc-line-total text-end';
            row.appendChild(totalCell);
            const locationCell = document.createElement('td');
            const location = element('input');
            location.name = 'viTriLuuTru';
            location.className = 'form-control form-control-sm';
            locationCell.appendChild(location);
            row.appendChild(locationCell);
        } else {
            const stockCell = element('td', 'Chọn hóa chất');
            stockCell.className = 'qc-available-stock text-nowrap';
            row.appendChild(stockCell);
            const openCell = document.createElement('td');
            const openedDate = element('input');
            openedDate.type = 'date';
            openedDate.name = 'ngayMoNap';
            openedDate.className = 'form-control form-control-sm';
            openCell.appendChild(openedDate);
            row.appendChild(openCell);
        }

        const noteCell = document.createElement('td');
        const note = element('input');
        note.name = 'ghiChu';
        note.className = 'form-control form-control-sm';
        noteCell.appendChild(note);
        row.appendChild(noteCell);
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
            if (batchSelect) {
                batchSelect.replaceChildren(new Option('Chọn lô còn tồn', ''));
                stockItems.filter((stock) =>
                    stock.tenHoaChat === chemical.tenHoaChat &&
                    (Number(stock.tonKho) > 0 || String(stock.id) === batchSelect.dataset.selectedId)
                ).forEach((stock) => {
                    batchSelect.appendChild(new Option(
                        `${stock.soLo || '(trống lô)'} · ${stock.quyCach || '(trống quy cách)'} · tồn ${stock.tonKho || 0}`,
                        stock.id
                    ));
                });
                if (batchSelect.dataset.selectedId) {
                    batchSelect.value = batchSelect.dataset.selectedId;
                    batchSelect.dispatchEvent(new Event('change'));
                    delete batchSelect.dataset.selectedId;
                }
            }
            updateStockWarnings();
        }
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
        if (batchSelect) {
            batchSelect.addEventListener('change', () => {
                const stock = stockItems.find((item) => String(item.id) === batchSelect.value);
                if (!stock) return;
                ['maSoTheKho', 'casCode', 'soLo', 'quyCach', 'soKiemSoat', 'hanDung'].forEach((field) => {
                    const input = row.querySelector(`[name="${field}"]`);
                    if (input) input.value = stock[field] || '';
                });
                row.querySelector('.qc-available-stock').textContent = `Tồn khả dụng: ${stock.tonKho || 0}`;
                updateStockWarnings();
            });
        }
        row.addEventListener('input', (event) => {
            if (type === 'nhap' && (event.target.name === 'soLuong' || event.target.name === 'donGia')) {
                const qty = Number(row.querySelector('[name="soLuong"]').value) || 0;
                const priceValue = Number(row.querySelector('[name="donGia"]').value) || 0;
                row.querySelector('.qc-line-total').textContent = (qty * priceValue).toFixed(4);
            }
            updateStockWarnings();
        });
        return row;
    }

    function addDetail(type, data) {
        const row = detailTemplate(type);
        document.getElementById('details-body').appendChild(row);
        if (data) {
            if (data.id) row.dataset.detailId = String(data.id);
            const name = data.tenHoaChat || (data.hoatChat && data.hoatChat.tenHoaChat) || '';
            const maSoTheKho = data.maSoTheKho || (data.hoatChat && data.hoatChat.maSoTheKho);
            const chemical = chemicalItems.find((item) =>
                item.tenHoaChat === name && (!maSoTheKho || item.maSoTheKho === maSoTheKho)
            ) || chemicalItems.find((item) => item.tenHoaChat === name);
            if (chemical) {
                const batchSelect = row.querySelector('[name="hoatChatId"]');
                if (batchSelect) batchSelect.dataset.selectedId = String(data.hoatChatId || '');
                row.selectChemical(chemical);
                if (data.hoatChat) {
                    ['congThucHoaHoc', 'maHoaChat'].forEach((field) => {
                        const input = row.querySelector(`[name="${field}"]`);
                        if (input && data.hoatChat[field] !== undefined && data.hoatChat[field] !== null) {
                            input.value = data.hoatChat[field];
                        }
                    });
                }
            }
            Object.keys(data).forEach((name) => {
                const input = row.querySelector(`[name="${name}"]`);
                if (input && data[name] !== null && data[name] !== undefined) input.value = data[name];
            });
            renderDetailDocuments(row, data);
            if (type === 'nhap') {
                const qty = Number(row.querySelector('[name="soLuong"]').value) || 0;
                const price = Number(row.querySelector('[name="donGia"]').value) || 0;
                row.querySelector('.qc-line-total').textContent = (qty * price).toFixed(4);
            }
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
        await loadVoucherList(type);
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
        form.querySelectorAll('input, select, textarea, button').forEach((input) => {
            if (input.id !== 'cancel-voucher') input.disabled = locked;
        });
        document.getElementById('save-draft').disabled = locked;
        document.getElementById('save-post').disabled = locked;
        document.getElementById('cancel-voucher').hidden = voucher.trangThai === 'CANCELLED' || !canUpdate;
        document.getElementById('cancel-voucher').disabled = voucher.trangThai === 'CANCELLED' || !canUpdate;
    }

    async function loadVoucherList(type) {
        const path = type === 'nhap' ? 'nhap' : 'xuat';
        const result = await request(`${apiRoot}/phieu-${path}?limit=20`);
        const body = document.getElementById('voucher-list');
        body.replaceChildren();
        if (!result.items.length) {
            const row = element('tr');
            const cell = element('td', 'Chưa có phiếu.', 'text-center text-muted py-3');
            cell.colSpan = 4;
            row.appendChild(cell);
            body.appendChild(row);
            return;
        }
        result.items.forEach((voucher) => {
            const row = document.createElement('tr');
            row.appendChild(element('td', voucher.soPhieu));
            row.appendChild(element('td', voucher[type === 'nhap' ? 'ngayNhap' : 'ngayXuat']));
            row.appendChild(element('td', voucher.trangThai));
            const action = document.createElement('td');
            const link = element('a', voucher.trangThai === 'DRAFT' ? 'Mở / sửa' : 'Xem');
            link.className = 'btn btn-sm btn-outline-primary';
            link.href = `${window.location.pathname}?id=${encodeURIComponent(voucher.id)}`;
            action.appendChild(link);
            row.appendChild(action);
            body.appendChild(row);
        });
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
                await loadVoucherList(type);
                await loadVoucher(type, loadedVoucher.id);
            } catch (error) {
                showMessage(error.message, 'danger');
            }
        });
        form.addEventListener('submit', (event) => event.preventDefault());

        Promise.all([loadStock(), loadCatalogs(), loadVoucherList(type)])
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

    if (screen === 'kho-hoachat') initStockScreen();
    if (screen === 'phieu-nhap') initVoucherScreen('nhap');
    if (screen === 'phieu-xuat') initVoucherScreen('xuat');
})();
