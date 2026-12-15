# Optional, inside the HTTPS server BEFORE the existing account regex.
# Never intercept login, uploads, private rows, sessions or write RPCs.
location ~ ^/(?:api/iw/(?:gallery|read/profile_published|rpc/(?:profile_leaderboard|builder_referral_public_badges))$|storage/v1/object/public/profile-assets/) {
    error_page 418 502 503 504 = @iw_public_legacy;
    if ($http_authorization != "") { return 418; }
    proxy_intercept_errors on;
    proxy_pass http://127.0.0.1:8817;
    proxy_http_version 1.1;
    proxy_set_header Host iwtxz.su;
    proxy_set_header Cookie "";
    proxy_set_header Authorization "";
    proxy_set_header Connection "";
    proxy_read_timeout 10s;
    access_log off;
}
location @iw_public_legacy {
    proxy_pass http://127.0.0.1:8816;
    proxy_http_version 1.1;
    proxy_set_header Host iwtxz.su;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header Authorization $http_authorization;
    proxy_read_timeout 45s;
    access_log off;
}
