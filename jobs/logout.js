(() => {
  const button = document.getElementById('logout'), status = document.getElementById('status');
  async function inspect() {
    try {
      const {data, error} = await supabaseClient.auth.getSession();
      if (error) throw error;
      button.disabled = !data.session;
      status.textContent = data.session ? '点击后退出当前设备的登录。' : '当前未登录，可返回账户页面登录。';
    } catch (_) { status.textContent = '检查登录状态失败，请刷新后重试。'; }
  }
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = '正在退出…';
    try {
      const {error} = await supabaseClient.auth.signOut({scope:'local'});
      if (error) throw error;
      const {data, error:checkError} = await supabaseClient.auth.getSession();
      if (checkError || data.session) throw checkError || new Error('session remains');
      status.textContent = '已退出登录。你可以继续浏览岗位，或返回账户页面切换账户。';
      button.hidden = true;
    } catch (_) {
      status.textContent = '退出未完成，请检查网络后重试。';
      button.disabled = false;
    }
  });
  inspect();
})();
