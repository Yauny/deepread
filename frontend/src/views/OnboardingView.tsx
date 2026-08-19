import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Input, Message } from '@arco-design/web-react'
import { createStore, StoreError } from '@/store/store'

/** 首日引导完成标记（localStorage） */
export const ONBOARDING_KEY = 'zhagen.onboardingDone'

/**
 * onboarding（PRD §4.4 / Z22）：首日三步，全部可跳过。
 * 1 欢迎（亮明"不强制"底牌）→ 2 第一问（留下首条闪念）→ 3 预告回响
 * 引导动作落在能兑现承诺的机制上：闪念进沉淀池，时间胶囊才会回放它。
 */
export default function OnboardingView() {
  const navigate = useNavigate()
  const store = createStore()

  const [step, setStep] = useState(1)
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  /** 跳过 / 完成统一出口：标记后进今日页（空态兜底） */
  const finish = () => {
    localStorage.setItem(ONBOARDING_KEY, '1')
    navigate('/', { replace: true })
  }

  const saveCapture = async () => {
    if (!content.trim()) {
      setStep(3)
      return
    }
    setSaving(true)
    try {
      await store.createNote({ content: content.trim(), kind: 'capture' })
      setSaved(true)
      setContent('')
    } catch (e) {
      if (e instanceof StoreError) Message.error(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="zg-onboarding">
      <button className="onb-skip" onClick={finish}>
        直接进入 →
      </button>

      <div className="onb-dots">
        {[1, 2, 3].map((i) => (
          <span key={i} className={i <= step ? 'onb-dot active' : 'onb-dot'} />
        ))}
      </div>

      <div className="onb-card">
        {step === 1 && (
          <div className="onb-step">
            <div className="onb-logo">根</div>
            <h1 className="onb-title">欢迎来到扎根</h1>
            <p className="onb-text">这里没有打卡，没有惩罚——只有你留下的东西。</p>
            <p className="onb-sub muted">向下扎根，向上生长</p>
            <Button type="primary" size="large" onClick={() => setStep(2)}>
              开始
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="onb-step">
            <div className="onb-q">现在，你脑子里有什么想记下的？</div>
            <Input.TextArea
              className="onb-textarea"
              placeholder="一句话、一个念头、一件想记住的小事……30 秒就够"
              value={content}
              onChange={setContent}
              autoSize={{ minRows: 3, maxRows: 8 }}
            />
            {saved ? <div className="capture-saved">✓ 闪念已收入沉淀池</div> : null}
            <div className="onb-actions">
              <Button size="large" loading={saving} onClick={() => void saveCapture()}>
                {saved ? '继续' : '存下这条闪念'}
              </Button>
              {!saved && (
                <Button size="large" type="text" onClick={() => setStep(3)}>
                  先不写
                </Button>
              )}
            </div>
            <p className="muted" style={{ marginTop: 10 }}>
              不写也没关系，随时可以从"＋捕捉"进来
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="onb-step">
            <div className="onb-echo">🕰</div>
            <h1 className="onb-title">你留下了第一条沉淀</h1>
            <p className="onb-text">将来某天，它会回来找你。</p>
            <p className="onb-sub muted">时间胶囊会回放你主动留下的东西——包括刚才那句</p>
            <Button type="primary" size="large" onClick={finish}>
              开始扎根
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
