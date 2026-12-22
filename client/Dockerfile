FROM node:24-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# Vite writes these into the bundle at build time, so they are public.
ARG VITE_API_URL
ARG VITE_API_KEY
# An absolute base keeps asset paths working on nested routes.
RUN npm run build -- --base=/

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
