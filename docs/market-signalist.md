# Market Signalist
The existing Phoenix.Web deployment serves wwwroot/market-signalist.html on GET / and /index.html for marketsignalist.ir and www.marketsignalist.ir. Keep the public page free of cookies, private API calls, customer data and external scripts. The language switch remembers only the language. The Assistant preview uses local example text.

Keep /phoenix, /login and all existing API and PWA endpoints working on the original hostname for installed clients. The root on phoenix.marketsignalist.ir uses the original login flow. Before updating the two public Phoenix links, confirm Cloudflare DNS, TLS, reverse proxy host preservation, login and API behavior on that subdomain. Do not copy sessions across origins. Do not change Hero or Caravan records.

Deploy via master after dotnet publish Phoenix.Web/Phoenix.Web.csproj -c Release. Verify anonymous GET / serves the homepage and /phoenix still requires login. To roll back, revert the landing commit. The website and product release workflow are separate from AI-CORE/whatsapp.
