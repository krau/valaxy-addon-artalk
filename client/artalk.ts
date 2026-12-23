import type { ComputedRef } from 'vue'
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppStore } from 'valaxy'
import Artalk from 'artalk'
import type { ArtalkOptions } from '../types'
import { useAddonArtalk } from './options'

/** 默认挂载点, 与 `components/ArtalkClient.vue` 中的容器保持一致 */
const DEFAULT_EL = '#ArtalkComment'

interface ArtalkEntry {
  artalk: Artalk
  /** 引用计数: 主题与 `<ArtalkClient />` 组件可能同时初始化同一个挂载点 */
  refs: number
}

const instances = new Map<Element, ArtalkEntry>()

/**
 * 初始化 Artalk 评论
 *
 * 同一个挂载点只会初始化一次, 否则页面上会出现多个评论框;
 * 最后一个使用者卸载时才销毁实例。
 */
export function useArtalk(options: ComputedRef<ArtalkOptions | undefined>) {
  const { locale } = useI18n()
  const appStore = useAppStore()
  let mounted: { key: Element, entry: ArtalkEntry, isOwner: boolean } | undefined

  onMounted(() => {
    const opts = options.value
    const el = opts?.el ?? DEFAULT_EL
    const targetEl = typeof el === 'string'
      ? document.querySelector<HTMLElement>(el)
      : el

    if (!targetEl)
      return

    const existing = instances.get(targetEl)
    if (existing) {
      existing.refs += 1
      mounted = { key: targetEl, entry: existing, isOwner: false }
      return
    }

    const entry: ArtalkEntry = {
      artalk: Artalk.init({
        ...opts,
        el: targetEl,
        locale: opts?.locale ?? locale.value,
        darkMode: opts?.darkMode ?? appStore.isDark,
      }),
      refs: 1,
    }
    instances.set(targetEl, entry)
    mounted = { key: targetEl, entry, isOwner: true }
  })

  watch(() => appStore.isDark, (dark) => {
    if (mounted?.isOwner && options.value?.darkMode === undefined)
      mounted.entry.artalk.setDarkMode(dark)
  })

  watch(locale, (newLocale) => {
    if (mounted?.isOwner && options.value?.locale === undefined)
      mounted.entry.artalk.update({ locale: newLocale })
  })

  onUnmounted(() => {
    if (!mounted)
      return

    mounted.entry.refs -= 1
    if (mounted.entry.refs > 0)
      return

    instances.delete(mounted.key)
    mounted.entry.artalk.destroy()
  })
}

export function useArtalkWithOptions() {
  const addonArtalk = useAddonArtalk()
  const options = computed(() => addonArtalk.value?.options)
  useArtalk(options)
}
