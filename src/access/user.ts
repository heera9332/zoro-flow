const isAdmin = (user: any) => {
  return user?.roles?.includes('super-admin') || user?.roles?.includes('admin')
}

export { isAdmin }
