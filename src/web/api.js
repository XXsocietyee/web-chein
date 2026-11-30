// 城瘾官网 · 统一后端 API 客户端与真实主题/商家数据层
// 接口契约源自 _handoff_contracts 及《城瘾官网_ICP-EDI过审功能改造方案_20261124.md》
import liveGames from './live-games.json';

export const API_BASE = 'https://www.chengyinhub.com/prod-api';
const TOKEN_KEY = 'chein_token';
const USER_KEY = 'chein_user';

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

export function getCachedUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function setCachedUser(user) {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch {}
}

export function clearSession() {
  setToken('');
  setCachedUser(null);
}

export function requireAuth(redirectPath) {
  if (!getToken()) {
    const target = redirectPath || (location.pathname + location.search);
    location.href = '/login.html?redirect=' + encodeURIComponent(target);
    return false;
  }
  return true;
}

export function makeRequestId(prefix = 'web') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`.slice(0, 64);
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`.slice(0, 64);
}

function handleUnauthorized(status, code) {
  if (status === 401 || code === 401) {
    clearSession();
    const err = new Error('登录状态已失效，请重新登录');
    err.code = 401;
    throw err;
  }
}

/** 表单参数 POST（登录类、列表类、报名状态类接口） */

// 网络不通时，浏览器只会抛一句 “Failed to fetch”。换成用户看得懂的话。
async function net(url, opts) {
  try { return await fetch(url, opts) } catch (e) { throw new Error('暂时连不上服务器，请稍后再试。') }
}

export async function postForm(path, data = {}, auth = false) {
  const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
  const token = getToken();
  if (auth && token) headers.Authorization = 'Bearer ' + token;

  const params = new URLSearchParams();
  Object.entries(data).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') params.append(k, String(v));
  });

  const res = await net(API_BASE + path, {
    method: 'POST',
    headers,
    body: params.toString(),
  });
  handleUnauthorized(res.status);
  const json = await res.json();
  handleUnauthorized(res.status, json.code);
  if (json.code !== 200) {
    const err = new Error(json.msg || '请求失败');
    err.code = json.code;
    err.payload = json;
    throw err;
  }
  return json;
}

/** JSON body POST（交易 quote / create、合规同意、商家列表等） */
export async function postJson(path, data = {}, auth = true) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (auth && token) headers.Authorization = 'Bearer ' + token;

  const res = await net(API_BASE + path, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });
  handleUnauthorized(res.status);
  const json = await res.json();
  handleUnauthorized(res.status, json.code);
  // 409(报价失效) / 410(订单过期) 交给调用方处理
  if (json.code !== 200 && json.code !== 409 && json.code !== 410) {
    const err = new Error(json.msg || '请求失败');
    err.code = json.code;
    err.payload = json;
    throw err;
  }
  return json;
}

export async function getJson(path, auth = false) {
  const headers = {};
  const token = getToken();
  if (auth && token) headers.Authorization = 'Bearer ' + token;
  const res = await net(API_BASE + path, { method: 'GET', headers });
  handleUnauthorized(res.status);
  const json = await res.json();
  handleUnauthorized(res.status, json.code);
  return json;
}

// ── 认证与账号 ──
export const sendSms = (phone) => postForm('/api/sms/send', { phone });

export const loginBySms = async (phone, code) => {
  const r = await postForm('/api/login/phone', { phone, code });
  if (r.token) setToken(r.token);
  if (r.data) setCachedUser(r.data);
  return r;
};

export const registerWeb = async (phone, smscode, password, nickname) => {
  const r = await postForm('/api/register/web', { phone, smscode, password, nickname });
  if (r.token) setToken(r.token);
  if (r.data) setCachedUser(r.data);
  return r;
};

export const resetPassword = (phone, smscode, password) =>
  postForm('/api/findpass', { phone, smscode, password });

export const fetchMe = async () => {
  const r = await postForm('/api/userInfo', {}, true);
  if (r.appUser) setCachedUser(r.appUser);
  return r.appUser;
};

export const logout = async () => {
  await postForm('/api/logout', {}, true).catch(() => {});
  clearSession();
};

export const deregisterPrecheck = () => postForm('/api/user/deregister/precheck', {}, true);
export const deregisterApply = (reason) => postForm('/api/user/deregister/apply', { reason }, true);
export const deregisterCancel = () => postForm('/api/user/deregister/cancel', {}, true);
export const deregisterStatus = () => getJson('/api/user/deregister/status', true);

// ── 协议与合规留痕 ──
export const getAgreement = (type) => getJson(`/api/agreement/get?type=${encodeURIComponent(type)}`);
export const recordAgreementConsent = (type, requestId = makeRequestId('agr')) =>
  postJson('/api/agreement/consent', { type, requestId }, true);

export const recordComplianceConsent = (docType, scene, eventType = 'AGREE', requestId = makeRequestId('cmp')) =>
  postJson('/api/compliance/consents', { docType, scene, eventType, requestId }, true);

// ── 内容、主题与商家 ──
export const fetchCategories = () => postForm('/api/category/list', {});
export const fetchTemplateList = (params = {}) => postForm('/api/template/list', { pageNum: 1, pageSize: 50, ...params });
export const fetchTemplateInfo = (id) => postForm('/api/template/info', { id });
export const fetchActivityList = (params = {}) => postForm('/api/activity/list', { pageNum: 1, pageSize: 50, ...params });
export const fetchMerchantList = (params = {}) => postJson('/api/merchant/list', { pageNum: 1, pageSize: 20, ...params }, false);
export const fetchMerchantPublicHome = (merchantId) => postForm('/api/merchant/public-home', { merchantId });
export const fetchMerchantReviews = (merchantId) => postForm('/api/merchant/reviews/public', { merchantId });

// ── 交易与订单 ──
export const quoteOrder = (payload) => postJson('/api/registration/quote', payload, true);
export const createOrder = (payload) => postJson('/api/registration/create', payload, true);
export const payOrderWeb = (id) => postForm('/api/registration/pay/web', { id }, true);
export const fetchOrders = (ownerType = 3, status = 0, isOnline = 0) =>
  postForm('/api/registration/list', { owner_type: ownerType, status, is_online: isOnline }, true);
export const fetchOrderInfo = (id) => postForm('/api/registration/info', { id }, true);
export const cancelOrder = (id) => postForm('/api/registration/cancel', { id }, true);
export const cancelRefundOrder = (id) => postForm('/api/registration/cancel-refund', { id }, true);

// ── 客服工单 ──
export const submitSupportTicket = (payload) => postForm('/api/support/ticket', payload, Boolean(getToken()));

// ── 网页版主题创作工作台（Creators Studio）──
export const createTopicV2 = (payload) => postJson('/api/topic/v2/create', payload, true);
export const fetchMyTopics = (params = {}) => postForm('/api/topic/list', { pageNum: 1, pageSize: 20, ...params }, true);
export const publishTemplate = (payload) => postJson('/api/template/publish', payload, true);
export const saveTemplateDraft = (payload) => postJson('/api/template/draft', payload, true);
export const fetchMyTemplates = (params = {}) => postForm('/api/template/my-list', { pageNum: 1, pageSize: 30, ...params }, true);
export const fetchMyTemplateInfo = (id) => postForm('/api/template/myinfo', { id }, true);
export const submitTemplateMarket = (memberTemplateId) => postForm(`/api/template/${encodeURIComponent(memberTemplateId)}/market-submit`, {}, true);
export const deleteMyTemplate = (id) => postForm('/api/template/delete', { id }, true);

// ── 商家工作台（Merchant Workspace）──
export const fetchMyMerchantInfo = () => postForm('/api/merchant/info', {}, true);
export const fetchMerchantBusinessStatus = () => postForm('/api/merchant/business-status', {}, true);
export const updateMerchantBusinessStatus = (businessStatus) => postForm('/api/merchant/business-status/update', { businessStatus }, true);
export const fetchMerchantCoopProfile = () => postForm('/api/merchant/coop-profile', {}, true);
export const saveMerchantCoopProfile = (payload) => postJson('/api/merchant/coop-profile/save', payload, true);
export const fetchMerchantDashboard = () => postForm('/api/merchant/dashboard', {}, true);
export const fetchMerchantTodoSummary = () => postForm('/api/merchant/todo-summary', {}, true);
export const fetchMerchantOrders = (params = {}) => postForm('/api/merchant/orders', { pageNum: 1, pageSize: 20, ...params }, true);
export const fetchMerchantVerifications = (params = {}) => postForm('/api/merchant/verification-records', { pageNum: 1, pageSize: 20, ...params }, true);
export const fetchRecruitableTopics = (params = {}) => postForm('/api/topic/list-to-merchant', { pageNum: 1, pageSize: 20, ...params }, true);

// ── 俱乐部生态与主理人工作台（Club Workspace）──
export const fetchClubList = (params = {}) => postForm('/api/club/list', { pageNum: 1, pageSize: 30, ...params }, false);
export const fetchClubDetail = (clubId) => postForm('/api/club/detail', { clubId, id: clubId }, Boolean(getToken()));
export const fetchMyClubApply = () => postForm('/api/club/my-apply', {}, true);
export const becomeClubLeader = (payload) => postJson('/api/club/become-leader', payload, true);
export const createClub = (payload) => postJson('/api/club/create', payload, true);
export const updateMyClub = (payload) => postJson('/api/club/update-mine', payload, true);
export const joinClub = (clubId) => postForm('/api/club/join', { clubId, id: clubId }, true);
export const fetchClubMembers = (clubId) => postForm('/api/club/members', { clubId, id: clubId }, true);
export const fetchClubJoinRequests = (clubId) => postForm('/api/club/join-requests', { clubId, id: clubId }, true);
export const approveClubJoin = (requestId) => postForm('/api/club/join-request/approve', { requestId, id: requestId }, true);
export const rejectClubJoin = (requestId) => postForm('/api/club/join-request/reject', { requestId, id: requestId }, true);

// ── 真实主题与商家快照（仅作 CORS/网络异常时的静态兜底，优先使用线上真实接口） ──
export const REAL_THEME_FALLBACK = [
  ...liveGames.topics,
  ...liveGames.templates,
].map((item) => ({
  ...item,
  priceText: item.priceText || '¥29.9',
  priceFen: item.priceFen || 2990,
}));

export const LIVE_COVER_BY_ID = Object.fromEntries(
  REAL_THEME_FALLBACK.filter((x) => x.imgUrl).map((x) => [String(x.id), x.imgUrl]),
);

export const REAL_MERCHANT_FALLBACK = [
  {
    id: 1,
    name: '滨江骑行装备专卖',
    description: '上海专业骑行装备供应商，提供高端自行车、安全装备和配件租赁服务，与多家骑行俱乐部合作定期组织骑行活动。',
    address: '上海市徐汇区龙腾大道3398号滨江骑行驿站',
    businessTime: '08:00-21:00',
    category: '运动健身',
  },
  {
    id: 2,
    name: '西湖龙井茶庄',
    description: '杭州龙井村百年老字号茶庄，专注于西湖龙井茶的种植、加工和销售，拥有自有茶园与传统制茶体验。',
    address: '杭州市西湖区龙井村',
    businessTime: '09:00-18:00',
    category: '茶饮体验',
  },
];
