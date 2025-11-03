<template>
  <div class="data-board-container">
    <div class="board-header">
      <h2>企业级实时协作数据看板</h2>
      <div class="user-info">
        <span>当前用户: {{ currentUser }}</span>
        <button @click="changeUser">切换用户</button>
      </div>
    </div>
    
    <div class="board-controls">
      <button @click="addChart">添加图表</button>
      <button @click="saveBoard">保存看板</button>
      <button @click="loadBoard">加载看板</button>
    </div>
    
    <div class="board-canvas">
      <div 
        v-for="chart in charts" 
        :key="chart.id"
        class="chart-item"
        :style="{ 
          left: chart.x + 'px', 
          top: chart.y + 'px', 
          width: chart.width + 'px', 
          height: chart.height + 'px' 
        }"
        draggable="true"
        @dragstart="onDragStart($event, chart.id)"
        @dragover="onDragOver($event)"
        @drop="onDrop($event, chart.id)"
      >
        <div class="chart-header">
          <span>{{ chart.title }}</span>
          <div class="chart-controls">
            <button @click="resizeChart(chart.id, 'w', 10)">+</button>
            <button @click="resizeChart(chart.id, 'w', -10)">-</button>
            <button @click="resizeChart(chart.id, 'h', 10)">+</button>
            <button @click="resizeChart(chart.id, 'h', -10)">-</button>
            <button @click="removeChart(chart.id)">×</button>
          </div>
        </div>
        <div class="chart-content">
          <div 
            class="chart-placeholder" 
            :id="'chart-' + chart.id"
            :style="{ width: '100%', height: 'calc(100% - 30px)' }"
          ></div>
        </div>
      </div>
    </div>
    
    <!-- 协作光标跟踪 -->
    <div 
      v-for="user in otherUsers" 
      :key="user.id"
      class="cursor-tracker"
      :style="{ 
        left: user.cursor.x + 'px', 
        top: user.cursor.y + 'px',
        color: user.color
      }"
    >
      {{ user.name }}
    </div>
  </div>
</template>

<script>
import * as echarts from 'echarts';
import ShareDB from 'sharedb';
import { getItem, setItem } from '../utils/utils';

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

export default {
  name: 'DataBoard',
  data() {
    return {
      socket: null,
      connection: null,
      doc: null,
      draggingChartId: null,
      chartInstances: {}
    };
  },
  computed: {
    charts() {
      return this.$store.getters.charts;
    },
    currentUser() {
      return this.$store.getters.currentUser;
    },
    otherUsers() {
      return this.$store.getters.otherUsers;
    }
  },
  mounted() {
    this.initSocket();
    this.initSharedDB();
    this.initCursorTracking();
    this.$store.dispatch('loadBoard');
    this.loadSampleData();
  },
  beforeDestroy() {
    // 清理资源
    if (this.socket) {
      this.socket.disconnect();
    }
    if (this.doc) {
      this.doc.unsubscribe();
    }
    // 销毁所有图表实例
    Object.values(this.chartInstances).forEach(instance => {
      instance.dispose();
    });
  },
  methods: {
    initSocket() {
      // 连接到WebSocket服务器
      const socketUrl = 'ws://localhost:3000';
      this.socket = new WebSocket(socketUrl);
      
      // 监听连接打开
      this.socket.onopen = () => {
        console.log('WebSocket连接已打开');
      };
      
      // 监听消息接收
      this.socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        
        switch (message.type) {
          case 'user-join':
            this.$store.dispatch('addOtherUser', message.user);
            break;
          case 'user-leave':
            this.$store.dispatch('removeOtherUser', message.userId);
            break;
          case 'cursor-update':
            this.$store.dispatch('updateOtherUserCursor', {
              userId: message.userId,
              position: message.cursor
            });
            break;
          default:
            break;
        }
      };
      
      // 监听连接关闭
      this.socket.onclose = () => {
        console.log('WebSocket连接已关闭');
      };
      
      // 监听错误
      this.socket.onerror = (error) => {
        console.error('WebSocket错误:', error);
      };
    },
    
    initSharedDB() {
      // 初始化ShareDB连接
      this.connection = new ShareDB.Connection(this.socket);
      
      // 获取或创建一个文档
      this.doc = this.connection.get('databoards', 'default');
      
      // 订阅文档变化
      this.doc.subscribe((err) => {
        if (err) throw err;
        
        // 如果文档不存在，创建一个新的
        if (!this.doc.data) {
          this.doc.create({
            charts: [],
            layout: 'grid'
          });
        } else {
          // 如果文档存在，加载数据
          this.$store.commit('SET_CHARTS', this.doc.data.charts);
          this.renderAllCharts();
        }
      });
      
      // 监听文档变化
      this.doc.on('op', () => {
        this.$store.commit('SET_CHARTS', this.doc.data.charts);
        this.renderAllCharts();
      });
      
      // 设置用户存在信息
      this.connection.submitPresence(this.doc, {
        user: this.currentUser,
        cursor: this.currentUser.cursor
      });
    },
    
    initCursorTracking() {
      // 监听鼠标移动，发送光标位置
      document.addEventListener('mousemove', (e) => {
        const position = { x: e.clientX, y: e.clientY };
        
        // 更新当前用户的光标位置
        this.currentUser.cursor = position;
        
        // 提交光标位置到ShareDB
        this.connection.submitPresence(this.doc, {
          user: this.currentUser,
          cursor: position
        });
      });
    },
    
    loadSampleData() {
      // 加载示例数据
      if (this.charts.length === 0) {
        this.$store.dispatch('addChart', {
          type: 'line',
          title: '销售趋势',
          data: [
            { name: '1月', value: 120 },
            { name: '2月', value: 200 },
            { name: '3月', value: 150 },
            { name: '4月', value: 80 },
            { name: '5月', value: 250 }
          ]
        });
        
        this.$store.dispatch('addChart', {
          type: 'bar',
          title: '产品销量',
          data: [
            { name: '产品A', value: 320 },
            { name: '产品B', value: 180 },
            { name: '产品C', value: 250 },
            { name: '产品D', value: 190 }
          ]
        });
        
        this.$store.dispatch('addChart', {
          type: 'pie',
          title: '市场份额',
          data: [
            { name: '公司A', value: 40 },
            { name: '公司B', value: 25 },
            { name: '公司C', value: 20 },
            { name: '其他', value: 15 }
          ]
        });
      }
    },
    
    addChart() {
      // 使用ShareDB添加图表
      const newChart = {
        id: `chart-${Date.now()}`,
        type: 'line',
        title: '新图表',
        data: [],
        x: 50 + Math.random() * (window.innerWidth - 400),
        y: 150 + Math.random() * (window.innerHeight - 300),
        width: 300,
        height: 200
      };
      
      // 使用ShareDB更新文档
      this.doc.submitOp({
        $push: { charts: newChart }
      });
    },
    
    removeChart(chartId) {
      const chartIndex = this.charts.findIndex(chart => chart.id === chartId);
      if (chartIndex !== -1) {
        // 使用ShareDB更新文档
        this.doc.submitOp({
          $splice: { charts: [[chartIndex, 1]] }
        });
        
        // 销毁图表实例
        if (this.chartInstances[chartId]) {
          this.chartInstances[chartId].dispose();
          delete this.chartInstances[chartId];
        }
      }
    },
    
    resizeChart(chartId, direction, delta) {
      const chartIndex = this.charts.findIndex(chart => chart.id === chartId);
      if (chartIndex !== -1) {
        const op = {};
        if (direction === 'w') {
          op[`charts.${chartIndex}.width`] = { $add: delta };
        } else if (direction === 'h') {
          op[`charts.${chartIndex}.height`] = { $add: delta };
        }
        
        // 使用ShareDB更新文档
        this.doc.submitOp(op);
      }
    },
    
    onDragStart(event, chartId) {
      this.draggingChartId = chartId;
      event.dataTransfer.effectAllowed = 'move';
    },
    
    onDragOver(event) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    },
    
    onDrop(event, chartId) {
      event.preventDefault();
      
      if (this.draggingChartId === chartId) {
        const chartIndex = this.charts.findIndex(chart => chart.id === chartId);
        if (chartIndex !== -1) {
          // 计算新的位置（考虑容器的偏移）
          const container = document.querySelector('.board-canvas');
          const rect = container.getBoundingClientRect();
          
          const newX = event.clientX - rect.left;
          const newY = event.clientY - rect.top;
          
          // 使用ShareDB更新文档
          this.doc.submitOp({
            $set: {
              [`charts.${chartIndex}.x`]: newX,
              [`charts.${chartIndex}.y`]: newY
            }
          });
        }
      }
      
      this.draggingChartId = null;
    },
    
    renderChart(chart) {
      const chartContainer = document.getElementById(`chart-${chart.id}`);
      if (!chartContainer) return;
      
      // 如果图表实例已经存在，销毁它
      if (this.chartInstances[chart.id]) {
        this.chartInstances[chart.id].dispose();
      }
      
      // 创建新的图表实例
      const chartInstance = echarts.init(chartContainer);
      this.chartInstances[chart.id] = chartInstance;
      
      // 根据图表类型设置不同的配置
      let option;
      
      switch (chart.type) {
        case 'line':
          option = {
            title: {
              text: chart.title,
              left: 'center'
            },
            tooltip: {
              trigger: 'axis'
            },
            xAxis: {
              type: 'category',
              data: chart.data.map(item => item.name)
            },
            yAxis: {
              type: 'value'
            },
            series: [
              {
                name: chart.title,
                type: 'line',
                data: chart.data.map(item => item.value),
                smooth: true
              }
            ]
          };
          break;
          
        case 'bar':
          option = {
            title: {
              text: chart.title,
              left: 'center'
            },
            tooltip: {
              trigger: 'axis',
              axisPointer: {
                type: 'shadow'
              }
            },
            xAxis: {
              type: 'category',
              data: chart.data.map(item => item.name)
            },
            yAxis: {
              type: 'value'
            },
            series: [
              {
                name: chart.title,
                type: 'bar',
                data: chart.data.map(item => item.value)
              }
            ]
          };
          break;
          
        case 'pie':
          option = {
            title: {
              text: chart.title,
              left: 'center'
            },
            tooltip: {
              trigger: 'item',
              formatter: '{a} <br/>{b}: {c} ({d}%)'
            },
            series: [
              {
                name: chart.title,
                type: 'pie',
                radius: '70%',
                center: ['50%', '50%'],
                data: chart.data,
                emphasis: {
                  itemStyle: {
                    shadowBlur: 10,
                    shadowOffsetX: 0,
                    shadowColor: 'rgba(0, 0, 0, 0.5)'
                  }
                }
              }
            ]
          };
          break;
          
        default:
          option = {
            title: {
              text: chart.title,
              left: 'center'
            },
            tooltip: {
              trigger: 'axis'
            },
            xAxis: {
              type: 'category',
              data: chart.data.map(item => item.name)
            },
            yAxis: {
              type: 'value'
            },
            series: [
              {
                name: chart.title,
                type: 'line',
                data: chart.data.map(item => item.value)
              }
            ]
          };
      }
      
      // 设置图表配置
      chartInstance.setOption(option);
      
      // 监听窗口大小变化，调整图表尺寸
      window.addEventListener('resize', () => {
        chartInstance.resize();
      });
    },
    
    renderAllCharts() {
      // 延迟渲染，确保DOM已经更新
      this.$nextTick(() => {
        this.charts.forEach(chart => {
          this.renderChart(chart);
        });
      });
    },
    
    saveBoard() {
      // 将看板数据保存到本地存储
      if (this.$store.dispatch('saveBoard')) {
        alert('看板已保存到本地存储');
      } else {
        alert('保存看板失败：' + this.$store.getters.error);
      }
    },
    
    loadBoard() {
      // 从本地存储加载看板数据
      this.$store.dispatch('loadBoard');
      alert('看板已从本地存储加载');
    },
    
    changeUser() {
      // 生成新的用户信息
      const newUser = this.$store.dispatch('generateNewUser');
      
      // 重新连接socket.io
      this.socket.disconnect();
      this.initSocket();
      
      // 重新连接ShareDB
      this.doc.unsubscribe();
      this.initSharedDB();
    }
  }
};
</script>

<style scoped>
.data-board-container {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background-color: #f5f7fa;
  font-family: 'Avenir', Helvetica, Arial, sans-serif;
}

.board-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 60px;
  background-color: #2c3e50;
  color: white;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  z-index: 100;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 10px;
}

.board-controls {
  position: fixed;
  top: 70px;
  left: 20px;
  z-index: 100;
  display: flex;
  gap: 10px;
}

.board-controls button {
  padding: 8px 15px;
  background-color: #3498db;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.board-controls button:hover {
  background-color: #2980b9;
}

.board-canvas {
  width: 100%;
  height: 100%;
  position: relative;
  padding-top: 80px;
}

.chart-item {
  position: absolute;
  background-color: white;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  cursor: move;
  transition: box-shadow 0.3s ease;
}

.chart-item:hover {
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
}

.chart-header {
  height: 30px;
  background-color: #3498db;
  color: white;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 10px;
  font-size: 14px;
}

.chart-controls {
  display: flex;
  gap: 5px;
}

.chart-controls button {
  width: 20px;
  height: 20px;
  background-color: rgba(255, 255, 255, 0.2);
  color: white;
  border: none;
  border-radius: 3px;
  cursor: pointer;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}

.chart-controls button:hover {
  background-color: rgba(255, 255, 255, 0.3);
}

.chart-content {
  width: 100%;
  height: calc(100% - 30px);
  padding: 10px;
}

.chart-placeholder {
  width: 100%;
  height: 100%;
}

.cursor-tracker {
  position: fixed;
  pointer-events: none;
  z-index: 1000;
  font-size: 14px;
  font-weight: bold;
  padding: 4px 8px;
  border-radius: 4px;
  background-color: rgba(0, 0, 0, 0.7);
  transform: translate(-50%, -100%);
}

button {
  padding: 5px 10px;
  background-color: #3498db;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

button:hover {
  background-color: #2980b9;
}
</style>