// A small repository boundary for explicitly local features only.
export function repository(key) {
  const storageKey = 'routemind.demo.' + key
  return {
    async list() {
      const rows = JSON.parse(localStorage.getItem(storageKey) || '[]')
      if (!Array.isArray(rows)) throw new Error('Invalid local records')
      return rows
    },
    async save(row) {
      const rows = await this.list()
      const index = rows.findIndex(r => r.id === row.id)
      if (index === -1) rows.unshift(row)
      else rows[index] = row
      localStorage.setItem(storageKey, JSON.stringify(rows))
      return rows
    },
    async remove(id) {
      const rows = (await this.list()).filter(r => r.id !== id)
      localStorage.setItem(storageKey, JSON.stringify(rows))
      return rows
    },
  }
}
export const shipments = repository('shipments')
export const inventory = repository('inventory')
