'use strict';

const moment = require('moment');
const tonKhoService = require('../services/tonKhoService');
const thietBiService = require('../services/thietBiService');

exports.index = async (req, res, next) => {
    try {
        const filters = {
            khoId: req.query.khoId || '',
            thietBiId: req.query.thietBiId || '',
            q: req.query.q || '',
            soSeri: req.query.soSeri || '',
            trangThaiSeri: req.query.trangThaiSeri || ''
        };

        const [khos, thietBis, tonKhos, seris] = await Promise.all([
            thietBiService.listKhos(),
            thietBiService.listThietBis(),
            tonKhoService.listTonKho({
                khoId: filters.khoId,
                thietBiId: filters.thietBiId,
                q: filters.q
            }),
            tonKhoService.listSeris({
                q: filters.soSeri,
                khoId: filters.khoId,
                thietBiId: filters.thietBiId,
                trangThai: filters.trangThaiSeri
            })
        ]);

        res.render('./pages/kho/ton_kho_index', {
            title: 'Tra cứu Tồn kho & Số Seri - MEDCEN',
            khos,
            thietBis,
            tonKhos,
            seris,
            filters
        });
    } catch (err) {
        next(err);
    }
};

exports.apiAvailableSeris = async (req, res, next) => {
    try {
        const { khoId, thietBiId } = req.query;
        const seris = await tonKhoService.getAvailableSeris({ khoId, thietBiId });
        res.json({ success: true, data: seris });
    } catch (err) {
        next(err);
    }
};

exports.baoCao = async (req, res, next) => {
    try {
        const tuNgay = req.query.tuNgay || moment().startOf('month').format('YYYY-MM-DD');
        const denNgay = req.query.denNgay || moment().endOf('month').format('YYYY-MM-DD');
        const khoId = req.query.khoId || '';

        const [khos, report] = await Promise.all([
            thietBiService.listKhos(),
            tonKhoService.getBaoCaoNhapXuatTon({ tuNgay, denNgay, khoId })
        ]);

        res.render('./pages/kho/bao_cao', {
            title: 'Báo cáo Nhập - Xuất - Tồn - MEDCEN',
            khos,
            report,
            filters: { tuNgay, denNgay, khoId }
        });
    } catch (err) {
        next(err);
    }
};

exports.exportNhapXuatTon = async (req, res, next) => {
    try {
        const tuNgay = req.query.tuNgay || moment().startOf('month').format('YYYY-MM-DD');
        const denNgay = req.query.denNgay || moment().endOf('month').format('YYYY-MM-DD');
        const khoId = req.query.khoId || '';

        const buffer = await tonKhoService.exportNhapXuatTonExcel({ tuNgay, denNgay, khoId });
        const fileName = `BaoCao_NhapXuatTon_${tuNgay}_${denNgay}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.send(buffer);
    } catch (err) {
        next(err);
    }
};

exports.exportPivotNhapKho = async (req, res, next) => {
    try {
        const tuNgay = req.query.tuNgay || moment().startOf('month').format('YYYY-MM-DD');
        const denNgay = req.query.denNgay || moment().endOf('month').format('YYYY-MM-DD');
        const khoId = req.query.khoId || '';

        const buffer = await tonKhoService.exportPivotNhapKhoExcel({ tuNgay, denNgay, khoId });
        const fileName = `BangTongHop_NhapKho_Pivot_${tuNgay}_${denNgay}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.send(buffer);
    } catch (err) {
        next(err);
    }
};
