import { getItem, setItem } from '../../utils/utils'

const state = {
  charts: [],
  layout: 'grid',
  isLoading: false,
  error: null
}

const mutations = {
  SET_CHARTS(state, charts) {
    state.charts = charts
  },
  ADD_CHART(state, chart) {
    state.charts.push(chart)
  },
  REMOVE_CHART(state, chartId) {
    state.charts = state.charts.filter(chart => chart.id !== chartId)
  },
  UPDATE_CHART(state, { chartId, updates }) {
    const chartIndex = state.charts.findIndex(chart => chart.id === chartId)
    if (chartIndex !== -1) {
      state.charts[chartIndex] = { ...state.charts[chartIndex], ...updates }
    }
  },
  SET_LAYOUT(state, layout) {
    state.layout = layout
  },
  SET_LOADING(state, isLoading) {
    state.isLoading = isLoading
  },
  SET_ERROR(state, error) {
    state.error = error
  }
}

const actions = {
  loadBoard({ commit }) {
    commit('SET_LOADING', true)
    try {
      const savedBoard = getItem('dataBoard')
      if (savedBoard) {
        commit('SET_CHARTS', savedBoard)
      }
      commit('SET_LOADING', false)
    } catch (error) {
      commit('SET_ERROR', error.message)
      commit('SET_LOADING', false)
    }
  },
  saveBoard({ state, commit }) {
    commit('SET_LOADING', true)
    try {
      setItem('dataBoard', state.charts)
      commit('SET_LOADING', false)
      return true
    } catch (error) {
      commit('SET_ERROR', error.message)
      commit('SET_LOADING', false)
      return false
    }
  },
  addChart({ commit }, chart) {
    const newChart = {
      id: `chart-${Date.now()}`,
      type: 'line',
      title: '新图表',
      data: [],
      x: 50,
      y: 150,
      width: 300,
      height: 200,
      ...chart
    }
    commit('ADD_CHART', newChart)
    return newChart
  },
  removeChart({ commit }, chartId) {
    commit('REMOVE_CHART', chartId)
  },
  updateChart({ commit }, { chartId, updates }) {
    commit('UPDATE_CHART', { chartId, updates })
  },
  resizeChart({ commit }, { chartId, direction, delta }) {
    commit('UPDATE_CHART', { 
      chartId, 
      updates: direction === 'w' ? { width: delta } : { height: delta } 
    })
  },
  moveChart({ commit }, { chartId, x, y }) {
    commit('UPDATE_CHART', { 
      chartId, 
      updates: { x, y } 
    })
  },
  updateChartData({ commit }, { chartId, data }) {
    commit('UPDATE_CHART', { 
      chartId, 
      updates: { data } 
    })
  },
  updateChartType({ commit }, { chartId, type }) {
    commit('UPDATE_CHART', { 
      chartId, 
      updates: { type } 
    })
  },
  updateChartTitle({ commit }, { chartId, title }) {
    commit('UPDATE_CHART', { 
      chartId, 
      updates: { title } 
    })
  }
}

const getters = {
  charts: state => state.charts,
  layout: state => state.layout,
  isLoading: state => state.isLoading,
  error: state => state.error,
  getChartById: state => chartId => state.charts.find(chart => chart.id === chartId)
}

export default {
  state,
  mutations,
  actions,
  getters
}