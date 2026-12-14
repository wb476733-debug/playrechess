# rechess plus · your setup steps

everything else is built and tested
these are the parts only you can do
about 15 minutes in total

## 1 let claude push to your playrechess repo

1 open https://github.com/apps/claude/installations/select_target
2 pick your account wb476733-debug
3 under repository access choose only select repositories
4 add playrechess
5 tap install or save
6 tell claude it's done and the code gets pushed

## 2 connect the repo to your netlify site

do this after claude says the code is pushed

1 open https://app.netlify.com/projects/playrechess
2 go to project configuration then build and deploy
3 under continuous deployment tap link repository
4 pick github and allow netlify if it asks
5 pick wb476733-debug/playrechess
6 leave the build command empty
7 publish directory is public
8 functions directory is netlify/functions
9 tap deploy

## 3 make the shopify app that reads your orders

shopify no longer makes keys inside the admin
new ones are made in the dev dashboard instead

1 open your apps settings at https://admin.shopify.com/store/dt40-017ay8-kp/settings/apps
2 tap develop apps
3 if it asks tap build apps in dev dashboard
4 tap create app then start from dev dashboard
5 name it rechess orders and tap create
6 on the versions page find scopes and add read_orders
7 leave app url as it is and redirect urls empty
8 tap release
9 go to settings then access requests
10 under protected customer data access tap manage
11 turn on customer data and the email field then tap request access
    shopify grants this right away with no review
12 back on the app page tap install app and pick your cozydecor store
13 open settings and find credentials
14 keep that page open for step 4

## 4 put the shopify app details into netlify

never paste these into a chat
they only go into netlify

1 open https://app.netlify.com/projects/playrechess
2 go to project configuration then environment variables
3 tap add a variable then add a single variable
4 key SHOPIFY_CLIENT_ID
5 value is the client id from shopify
6 scopes choose functions
7 tap create variable
8 add a second one the same way
9 key SHOPIFY_CLIENT_SECRET
10 value is the client secret from shopify
11 tick contains secret values
12 scopes choose functions
13 tap create variable
14 go to deploys then trigger deploy then deploy project

## 5 go live

1 open the rechess plus product at https://admin.shopify.com/store/dt40-017ay8-kp/products/15604572291326
2 set status to active
3 under sales channels make sure online store is on
4 tap save
5 check payouts at https://admin.shopify.com/store/dt40-017ay8-kp/settings/payments
6 keep the store without a password page or checkout stops working

## 6 test it once

1 open https://playrechess.netlify.app and sign in
2 tap a locked bot and tap unlock for $9.99
3 pay with the same email you signed in with
4 come back to the rechess tab
5 plus should turn on by itself within a few seconds
6 you can refund the test order in shopify afterward and plus turns off again
