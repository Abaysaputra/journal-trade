import axios from 'axios';

const http = axios.create({
    baseURL: '/api',
    headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
    },
});

function buildTradeFormData(payload, screenshotFile = null, removeScreenshot = false, methodOverride = null) {
    const fd = new FormData();
    if (methodOverride) {
        fd.append('_method', methodOverride);
    }
    Object.entries(payload).forEach(([key, val]) => {
        if (val === null || val === undefined || val === '') return;
        if (typeof val === 'boolean') {
            fd.append(key, val ? '1' : '0');
        } else {
            fd.append(key, String(val));
        }
    });
    if (removeScreenshot) {
        fd.append('remove_screenshot', '1');
    }
    if (screenshotFile) {
        fd.append('screenshot', screenshotFile);
    }
    return fd;
}

export const api = {
    async bootstrap() {
        const { data } = await http.get('/bootstrap');
        return data;
    },

    async getAccounts() {
        const { data } = await http.get('/accounts');
        return data.accounts;
    },

    async createAccount(payload) {
        const { data } = await http.post('/accounts', payload);
        return data.account;
    },

    async updateAccount(accountId, payload) {
        const { data } = await http.put(`/accounts/${accountId}`, payload);
        return data.account;
    },

    async deleteAccount(accountId) {
        const { data } = await http.delete(`/accounts/${accountId}`);
        return data;
    },

    async seedDemo(accountId) {
        const { data } = await http.post(`/accounts/${accountId}/seed-demo`);
        return data;
    },

    async wipeTrades(accountId) {
        const { data } = await http.delete(`/accounts/${accountId}/trades`);
        return data;
    },

    async getDashboard(params) {
        const { data } = await http.get('/dashboard', { params });
        return data;
    },

    async getCalendar(params) {
        const { data } = await http.get('/calendar', { params });
        return data;
    },

    async saveDailyJournal(payload) {
        const { data } = await http.put('/calendar/journal', payload);
        return data.journal;
    },

    async getTrades(params) {
        const { data } = await http.get('/trades', { params });
        return data;
    },

    async createTrade(payload, screenshotFile = null) {
        const fd = buildTradeFormData(payload, screenshotFile, false, null);
        const { data } = await http.post('/trades', fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        return data;
    },

    async updateTrade(tradeId, payload, screenshotFile = null, removeScreenshot = false) {
        const fd = buildTradeFormData(payload, screenshotFile, removeScreenshot, 'PUT');
        const { data } = await http.post(`/trades/${tradeId}`, fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        return data;
    },

    async deleteTrade(tradeId) {
        const { data } = await http.delete(`/trades/${tradeId}`);
        return data;
    },

    getExportCsvUrl(accountId) {
        return `/api/trades/export-csv?account_id=${encodeURIComponent(accountId)}`;
    },
};
