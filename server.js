const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const WebSocketJSONStream = require('@teamwork/websocket-json-stream');
const ShareDB = require('sharedb');
const path = require('path');

// 创建ShareDB实例
const backend = new ShareDB({ presence: true });



// 创建Express应用
const app = express();

// 创建HTTP服务器
const server = http.createServer(app);

// 提供静态文件服务
app.use(express.static(path.join(__dirname, 'dist')));

// 所有请求都返回index.html，以便支持Vue Router的history模式
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// 连接任何传入的WebSocket连接到ShareDB
const wss = new WebSocket.Server({ server: server });

// 存储所有连接的用户
const users = new Map();

wss.on('connection', (ws) => {
  console.log(`用户 ${ws._socket.remoteAddress} 已连接`);
  
  // 创建WebSocketJSONStream
  const stream = new WebSocketJSONStream(ws);
  
  // 监听stream上的消息
  stream.on('data', (data) => {
    if (data.a === 'presence' && data.p && data.p.user) {
      // 处理用户存在信息
      const user = data.p.user;
      users.set(ws, user);
      
      // 向所有其他用户广播用户加入信息
      broadcastUserJoin(user);
    } else if (data.a === 'presence' && data.p && data.p.cursor) {
      // 处理光标位置更新
      const user = users.get(ws);
      if (user) {
        // 向所有其他用户广播光标位置更新
        broadcastCursorUpdate(user.id, data.p.cursor);
      }
    }
  });
  
  // 监听连接关闭
  ws.on('close', () => {
    const user = users.get(ws);
    if (user) {
      console.log(`用户 ${user.name} (${user.id}) 已离开`);
      
      // 从用户映射中移除
      users.delete(ws);
      
      // 向所有其他用户广播用户离开信息
      broadcastUserLeave(user.id);
    }
  });
  
  // 连接ShareDB
  backend.listen(stream);
});

// 广播用户加入信息
function broadcastUserJoin(user) {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify({
        type: 'user-join',
        user
      }));
    }
  });
}

// 广播用户离开信息
function broadcastUserLeave(userId) {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify({
        type: 'user-leave',
        userId
      }));
    }
  });
}

// 广播光标位置更新
function broadcastCursorUpdate(userId, cursor) {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify({
        type: 'cursor-update',
        userId,
        cursor
      }));
    }
  });
}

// 启动服务器
function startServer() {
  const PORT = process.env.PORT || 3000;
  server.listen(PORT, () => {
    console.log(`服务器正在监听端口 ${PORT}`);
    console.log(`访问地址: http://localhost:${PORT}`);
  });
}

// 创建初始文档
function createDoc(callback) {
  const connection = backend.connect();
  const doc = connection.get('databoards', 'default');
  doc.fetch((err) => {
    if (err) throw err;
    if (doc.type === null) {
      doc.create({
        charts: [],
        layout: 'grid'
      }, callback);
      return;
    }
    callback();
  });
}

// 创建初始文档
createDoc(startServer);