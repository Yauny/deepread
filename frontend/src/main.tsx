import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { ConfigProvider } from '@arco-design/web-react'
import zhCN from '@arco-design/web-react/es/locale/zh-CN'
import '@arco-design/web-react/dist/css/arco.css'

import App from './App'
import './styles/main.css'

// Hash 路由：静态托管（GitHub Pages / Vercel / Netlify）无需服务器重写规则
ReactDOM.createRoot(document.getElementById('app')!).render(
  <ConfigProvider locale={zhCN}>
    <HashRouter>
      <App />
    </HashRouter>
  </ConfigProvider>,
)
