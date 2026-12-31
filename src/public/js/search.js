(() => {
  const input = document.querySelector('[data-search-input]')
  const panel = document.querySelector('[data-search-panel]')
  const form = input ? input.closest('form') : null
  if (!input || !panel || !form) return

  let timer = null
  let controller = null
  let activeIndex = -1
  let options = []

  const close = () => {
    panel.hidden = true
    panel.innerHTML = ''
    options = []
    activeIndex = -1
    input.setAttribute('aria-expanded', 'false')
    input.removeAttribute('aria-activedescendant')
  }

  const setActive = (index) => {
    activeIndex = index
    options.forEach((option, optionIndex) => {
      const active = optionIndex === activeIndex
      option.classList.toggle('is-active', active)
      option.setAttribute('aria-selected', active ? 'true' : 'false')
      if (active) input.setAttribute('aria-activedescendant', option.id)
    })
    if (activeIndex < 0) input.removeAttribute('aria-activedescendant')
  }

  const render = (results) => {
    if (!results.length) {
      panel.hidden = false
      panel.innerHTML = '<div class="search-empty">No matching articles.</div>'
      input.setAttribute('aria-expanded', 'true')
      options = []
      activeIndex = -1
      return
    }

    panel.hidden = false
    panel.innerHTML = results.map((result, index) => {
      const title = String(result.title || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
      const author = String(result.author || 'CBWAwiki contributors').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
      const slug = encodeURIComponent(result.slug || '')
      return `<a class="search-option" id="search-option-${index}" role="option" aria-selected="false" href="/wiki/${slug}"><span class="search-option-title">${title}</span><span class="search-option-author">${author}</span></a>`
    }).join('')
    options = Array.from(panel.querySelectorAll('.search-option'))
    activeIndex = -1
    input.setAttribute('aria-expanded', 'true')
  }

  const fetchResults = async (query) => {
    if (controller) controller.abort()
    controller = new AbortController()
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal
      })
      if (!response.ok) {
        close()
        return
      }
      const data = await response.json()
      const current = input.value.trim()
      if (current !== query) return
      render(Array.isArray(data.results) ? data.results : [])
    } catch (error) {
      if (error.name !== 'AbortError') close()
    }
  }

  const schedule = () => {
    window.clearTimeout(timer)
    const query = input.value.trim()
    if (!query) {
      close()
      return
    }
    timer = window.setTimeout(() => {
      fetchResults(query)
    }, 120)
  }

  input.addEventListener('input', schedule)

  input.addEventListener('keydown', (event) => {
    if (panel.hidden) {
      if (event.key === 'ArrowDown' && input.value.trim()) {
        schedule()
      }
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!options.length) return
      setActive(Math.min(activeIndex + 1, options.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (!options.length) return
      setActive(Math.max(activeIndex - 1, -1))
    } else if (event.key === 'Enter' && activeIndex >= 0 && options[activeIndex]) {
      event.preventDefault()
      window.location.href = options[activeIndex].href
    } else if (event.key === 'Escape') {
      close()
    }
  })

  panel.addEventListener('mousedown', (event) => {
    const option = event.target.closest('.search-option')
    if (option) event.preventDefault()
  })

  document.addEventListener('click', (event) => {
    if (!form.contains(event.target)) close()
  })

  form.addEventListener('submit', () => {
    close()
  })
})()
