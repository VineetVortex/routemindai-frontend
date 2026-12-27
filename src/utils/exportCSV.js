function quote(value) {
  let text = String(value ?? '')
  if (typeof value === 'string' && /^\s*[=+@-]/.test(text)) text = "'" + text
  return '"' + text.replaceAll('"', '""') + '"'
}

export function exportCSV(name, rows) {
  if (!rows.length) return
  const keys = Object.keys(rows[0])
  const csv = [keys, ...rows.map(row => keys.map(key => row[key]))]
    .map(row => row.map(quote).join(',')).join('\r\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }))
  link.download = 'routemind-' + name + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
