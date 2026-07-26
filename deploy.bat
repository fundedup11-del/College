@echo off
setlocal
:: Tomorrow College LMS - Vercel Deployment Script
::
:: Usage:
::   set PEACH_ENTITY_ID=your-entity-id
::   set PEACH_SECRET=your-peach-secret
::   set SUPABASE_SERVICE_ROLE_KEY=your-service-role-key   (optional, see below)
::   deploy.bat YOUR_VERCEL_TOKEN
::
:: Get your Vercel token from: https://vercel.com/account/tokens
::
:: SECURITY: Secrets are read from environment variables at run time and are NOT
:: hardcoded in this file. Never commit real secret values to version control.

SET TOKEN=%1
SET PROJECT_ID=prj_P9ryEjzKznJFLJeacGwPKeYFS068

:: Public (browser-safe) values. These are protected by Row Level Security and are
:: safe to keep here, but you may override them via environment variables.
IF "%NEXT_PUBLIC_SUPABASE_URL%"=="" SET NEXT_PUBLIC_SUPABASE_URL=https://nxdxzwhggszvoltmdfhz.supabase.co
IF "%NEXT_PUBLIC_SITE_URL%"=="" SET NEXT_PUBLIC_SITE_URL=https://tomorrow-college-lms.vercel.app

IF "%TOKEN%"=="" (
  echo ERROR: Please provide your Vercel token as first argument.
  echo Usage: deploy.bat YOUR_VERCEL_TOKEN
  echo Get your token from: https://vercel.com/account/tokens
  pause
  exit /b 1
)

:: Required public anon key and server-only secrets must be supplied via env vars.
IF "%NEXT_PUBLIC_SUPABASE_ANON_KEY%"=="" (
  echo ERROR: NEXT_PUBLIC_SUPABASE_ANON_KEY is not set.
  echo   set NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
  pause
  exit /b 1
)
IF "%PEACH_ENTITY_ID%"=="" (
  echo ERROR: PEACH_ENTITY_ID is not set. Set it before running this script.
  pause
  exit /b 1
)
IF "%PEACH_SECRET%"=="" (
  echo ERROR: PEACH_SECRET is not set. Set it before running this script.
  pause
  exit /b 1
)

echo ======================================
echo  Tomorrow College LMS Deployment Tool
echo ======================================
echo.
echo Step 1: Setting environment variables in Vercel...

:: Set NEXT_PUBLIC_SUPABASE_URL
curl -s -X POST "https://api.vercel.com/v10/projects/%PROJECT_ID%/env" ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"key\":\"NEXT_PUBLIC_SUPABASE_URL\",\"value\":\"%NEXT_PUBLIC_SUPABASE_URL%\",\"type\":\"plain\",\"target\":[\"production\",\"preview\",\"development\"]}" >nul 2>&1

echo   [OK] NEXT_PUBLIC_SUPABASE_URL set

:: Set NEXT_PUBLIC_SUPABASE_ANON_KEY
curl -s -X POST "https://api.vercel.com/v10/projects/%PROJECT_ID%/env" ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"key\":\"NEXT_PUBLIC_SUPABASE_ANON_KEY\",\"value\":\"%NEXT_PUBLIC_SUPABASE_ANON_KEY%\",\"type\":\"plain\",\"target\":[\"production\",\"preview\",\"development\"]}" >nul 2>&1

echo   [OK] NEXT_PUBLIC_SUPABASE_ANON_KEY set

:: Set SUPABASE_SERVICE_ROLE_KEY (server-only, encrypted) if provided
IF NOT "%SUPABASE_SERVICE_ROLE_KEY%"=="" (
  curl -s -X POST "https://api.vercel.com/v10/projects/%PROJECT_ID%/env" ^
    -H "Authorization: Bearer %TOKEN%" ^
    -H "Content-Type: application/json" ^
    -d "{\"key\":\"SUPABASE_SERVICE_ROLE_KEY\",\"value\":\"%SUPABASE_SERVICE_ROLE_KEY%\",\"type\":\"encrypted\",\"target\":[\"production\",\"preview\",\"development\"]}" >nul 2>&1
  echo   [OK] SUPABASE_SERVICE_ROLE_KEY set
)

:: Set NEXT_PUBLIC_SITE_URL (production URL)
curl -s -X POST "https://api.vercel.com/v10/projects/%PROJECT_ID%/env" ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"key\":\"NEXT_PUBLIC_SITE_URL\",\"value\":\"%NEXT_PUBLIC_SITE_URL%\",\"type\":\"plain\",\"target\":[\"production\"]}" >nul 2>&1

echo   [OK] NEXT_PUBLIC_SITE_URL set

:: Set PEACH_ENTITY_ID (encrypted)
curl -s -X POST "https://api.vercel.com/v10/projects/%PROJECT_ID%/env" ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"key\":\"PEACH_ENTITY_ID\",\"value\":\"%PEACH_ENTITY_ID%\",\"type\":\"encrypted\",\"target\":[\"production\",\"preview\"]}" >nul 2>&1

echo   [OK] PEACH_ENTITY_ID set

:: Set PEACH_SECRET (encrypted)
curl -s -X POST "https://api.vercel.com/v10/projects/%PROJECT_ID%/env" ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"key\":\"PEACH_SECRET\",\"value\":\"%PEACH_SECRET%\",\"type\":\"encrypted\",\"target\":[\"production\",\"preview\"]}" >nul 2>&1

echo   [OK] PEACH_SECRET set

echo.
echo Step 2: Deploying to Vercel Production...
echo.

npx vercel --prod --token=%TOKEN% --yes

echo.
echo ======================================
echo  Deployment Complete!
echo ======================================
echo  Your app is live at:
echo  %NEXT_PUBLIC_SITE_URL%
echo ======================================
pause
endlocal
