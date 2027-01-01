# Include inside the existing iwtxz.su HTTPS server. Keep all other routes unchanged.
location ~ ^/(api/iw/|auth/v1/(settings|user)$|rest/v1/(profile_accounts|profile_published)$|storage/v1/object/public/profile-assets/) {
    client_max_body_size 6m;
    proxy_pass http://127.0.0.1:8816;
    proxy_set_header Host iwtxz.su;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header Authorization $http_authorization;
    proxy_http_version 1.1;
    proxy_read_timeout 45s;
    access_log off;
}
