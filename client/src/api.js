import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5050/api'
export const SERVER_BASE = API_URL.replace(/\/?api\/?$/, '')
const api = axios.create({ baseURL: API_URL })

export async function getCandidates() {
  const { data } = await api.get('/candidates')
  return data
}

export async function getCandidate(id) {
  const { data } = await api.get(`/candidates/${id}`)
  return data
}

export async function createCandidate(form, { onUploadProgress } = {}) {
  // Let Axios set the correct multipart boundary automatically
  const { data } = await api.post('/candidates', form, { onUploadProgress })
  return data
}

export async function setBenchmark(id, isBenchmark) {
  const { data } = await api.put(`/candidates/${id}/benchmark`, { isBenchmark })
  return data
}

export async function deleteCandidate(id) {
  const { data } = await api.delete(`/candidates/${id}`)
  return data
}

export async function reevaluateCandidate(id, { retranscribe = false } = {}) {
  const { data } = await api.post(`/candidates/${id}/reevaluate`, { retranscribe })
  return data
}

export async function compareCandidates(candidateIds, benchmarkId) {
  const { data } = await api.post('/compare', { candidateIds, benchmarkId })
  return data
}

export async function compareInsights(payload, weights) {
  const { data } = await api.post('/compare/insights', { payload, weights })
  return data
}

export default api
