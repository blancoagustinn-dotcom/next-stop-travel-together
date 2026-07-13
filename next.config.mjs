/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // El linting es sólo estilo: no debe frenar el deploy en producción.
  // (Igual conviene correr `npm run lint` localmente durante el desarrollo.)
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
