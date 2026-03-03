#!/usr/bin/env python3
"""
通过 genspark_sdk 调用 LLM，接收 stdin JSON，输出 stdout JSON
每次调用都新建连接，确保使用最新 token
"""
import asyncio, sys, json, os

async def main():
    try:
        raw = sys.stdin.read()
        req = json.loads(raw)
        system_prompt = req.get("system", "You are a helpful assistant.")
        user_message  = req.get("message", "")

        import genspark_sdk
        async with genspark_sdk.GenSparkSDK() as sdk:
            combined = f"System instruction: {system_prompt}\n\nUser: {user_message}"
            result = await sdk.execute_llm_prompt(combined, user_message)

        # result 可能是 dict 或 str
        if isinstance(result, dict):
            content = result.get("result", json.dumps(result, ensure_ascii=False))
        else:
            content = str(result)

        print(json.dumps({"success": True, "content": content}))

    except Exception as e:
        print(json.dumps({"success": False, "error": str(e)}))

asyncio.run(main())
