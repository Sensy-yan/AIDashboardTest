#!/bin/bash
export OPENAI_API_KEY=$(python3 -c "
import yaml, os, re
with open(os.path.expanduser('~/.genspark_llm.yaml')) as f:
    config = yaml.safe_load(f)
api_key = config['openai']['api_key']
m = re.match(r'^\\\${(.+)}\$', api_key)
if m:
    api_key = os.environ.get(m.group(1), api_key)
print(api_key)
")
export DATABASE_URL="postgresql://saasuser:saaspass123@localhost:5432/saas_reports"
export OPENAI_BASE_URL="https://www.genspark.ai/api/llm_proxy/v1"
export PORT="3000"
echo "Starting with OPENAI_KEY: ${OPENAI_API_KEY:0:20}..."
exec node --import tsx/esm /home/user/webapp/src/index.ts
