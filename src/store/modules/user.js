// 随机生成颜色
function getRandomColor() {
  const letters = '0123456789ABCDEF';
  let color = '#';
  for (let i = 0; i < 6; i++) {
    color += letters[Math.floor(Math.random() * 16)];
  }
  return color;
}

// 随机生成用户名
function getRandomName() {
  const names = ['张三', '李四', '王五', '赵六', '钱七', '孙八', '周九', '吴十'];
  return names[Math.floor(Math.random() * names.length)];
}

const state = {
  currentUser: {
    id: `user-${Date.now()}`,
    name: getRandomName(),
    color: getRandomColor(),
    cursor: { x: 0, y: 0 }
  },
  otherUsers: []
}

const mutations = {
  SET_CURRENT_USER(state, user) {
    state.currentUser = user
  },
  ADD_OTHER_USER(state, user) {
    state.otherUsers.push(user)
  },
  REMOVE_OTHER_USER(state, userId) {
    state.otherUsers = state.otherUsers.filter(user => user.id !== userId)
  },
  UPDATE_OTHER_USER_CURSOR(state, { userId, position }) {
    const userIndex = state.otherUsers.findIndex(user => user.id === userId)
    if (userIndex !== -1) {
      state.otherUsers[userIndex].cursor = position
    }
  },
  CLEAR_OTHER_USERS(state) {
    state.otherUsers = []
  }
}

const actions = {
  updateCurrentUser({ commit }, user) {
    commit('SET_CURRENT_USER', user)
  },
  addOtherUser({ commit }, user) {
    commit('ADD_OTHER_USER', user)
  },
  removeOtherUser({ commit }, userId) {
    commit('REMOVE_OTHER_USER', userId)
  },
  updateOtherUserCursor({ commit }, data) {
    commit('UPDATE_OTHER_USER_CURSOR', data)
  },
  clearOtherUsers({ commit }) {
    commit('CLEAR_OTHER_USERS')
  },
  generateNewUser({ commit }) {
    const newUser = {
      id: `user-${Date.now()}`,
      name: getRandomName(),
      color: getRandomColor(),
      cursor: { x: 0, y: 0 }
    }
    commit('SET_CURRENT_USER', newUser)
    return newUser
  }
}

const getters = {
  currentUser: state => state.currentUser,
  otherUsers: state => state.otherUsers
}

export default {
  state,
  mutations,
  actions,
  getters
}