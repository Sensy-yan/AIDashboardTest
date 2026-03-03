#!/usr/bin/env python3
"""
Local LLM proxy service that uses genspark_sdk
Runs on port 8080 and proxies requests to genspark AI
"""
import asyncio
import json
import os
import sys
from http.server import HTTPServer, BaseHTTPRequestHandler
import threading

try:
    import genspark_sdk
except ImportError:
    print("genspark_sdk not available", file=sys.stderr)
    sys.exit(1)

class LLMProxyHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass  # suppress default logging
    
    def do_POST(self):
        if self.path == '/chat':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length)
            try:
                data = json.loads(body)
                system_prompt = data.get('system', 'You are a helpful assistant.')
                user_message = data.get('message', '')
                
                # Run async SDK call
                result = asyncio.run(self._call_llm(system_prompt, user_message))
                
                response_data = json.dumps({'content': result, 'success': True})
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(response_data.encode())
            except Exception as e:
                error_data = json.dumps({'error': str(e), 'success': False})
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(error_data.encode())
        else:
            self.send_response(404)
            self.end_headers()
    
    async def _call_llm(self, system_prompt, user_message):
        async with genspark_sdk.GenSparkSDK() as sdk:
            prompt = f"""System: {system_prompt}

User: {user_message}

Please respond to the user's request. If asked to return JSON, return only valid JSON."""
            result = await sdk.execute_llm_prompt(prompt, user_message)
            if isinstance(result, dict):
                if 'result' in result:
                    return result['result']
                return json.dumps(result)
            return str(result)

def run_server():
    server = HTTPServer(('127.0.0.1', 8080), LLMProxyHandler)
    print(f"LLM Proxy running on http://127.0.0.1:8080", flush=True)
    server.serve_forever()

if __name__ == '__main__':
    run_server()
