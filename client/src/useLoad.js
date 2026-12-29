import { useEffect, useRef, useState } from 'react'
import { callApi } from './api'
import { memory } from './cache'

const cacheKey = (action, json) => `${action}|${json}`

/** 이미 받은 내용을 넣어 두면 그 화면을 열 때 바로 보인다 */
export const remember = (action, params, data) => memory.set(cacheKey(action, JSON.stringify(params)), data)

/** 글이 지워지는 등 목록이 바뀌었을 때 전에 받은 내용을 버린다 */
export const forget = (action) => {
  [...memory.keys()].filter((key) => key.startsWith(`${action}|`)).forEach((key) => memory.delete(key))
}

/**
 * 화면을 열 때 서버에서 불러온다. key나 params가 바뀌면 다시 부른다.
 * 전에 받은 내용이 있으면 그것을 먼저 돌려준다. setData로 받은 내용을 고칠 수 있다
 */
export function useLoad(action, params, key, onExpired) {
  const [result, setResult] = useState(null)
  const edits = useRef(0)
  const json = JSON.stringify(params)
  const cached = cacheKey(action, json)
  const id = `${key}|${cached}`

  useEffect(() => {
    let ignore = false // 늦게 온 이전 답이 새 답을 덮지 않게 한다
    const before = edits.current
    callApi(action, JSON.parse(json))
      .then((data) => {
        // 기다리는 동안 좋아요 · 댓글로 고쳤으면 그 전에 읽은 이 답은 낡은 것이다
        if (ignore || edits.current !== before) return
        memory.set(cached, data)
        setResult({ id, data })
      })
      .catch((err) => {
        if (ignore) return
        if (err.code === 'UNAUTHORIZED') {
          onExpired(err.message)
          return
        }
        if (err.code === 'NOT_FOUND') memory.delete(cached)
        setResult({ id, data: memory.get(cached), error: err.message })
      })
    return () => { ignore = true }
  }, [action, json, cached, id, onExpired])

  const setData = (change) => {
    edits.current += 1
    const data = { ...memory.get(cached), ...change }
    memory.set(cached, data)
    setResult({ id, data })
  }

  const current = result?.id === id ? result : { data: memory.get(cached) }
  return { data: current.data, error: current.error, setData }
}
