import json
import os
import boto3
import openai
from datetime import datetime
from typing import Dict, List
import uuid

# Configuration
openai.api_key = os.getenv('OPENAI_API_KEY')
dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.getenv('DYNAMODB_TABLE', 'chatbot-conversations'))

# Constantes
MAX_CONVERSATION_LENGTH = 20  # Messages max par conversation
MAX_TOKENS = 800  # Limite tokens OpenAI
MODEL = "gpt-3.5-turbo"
TEMPERATURE = 0.7

# Prompt système DevOps/AWS/IA spécialisé
SYSTEM_PROMPT = """Tu es un assistant expert en DevOps, Cloud AWS, Terraform, Docker, Kubernetes et Intelligence Artificielle.

🎯 DOMAINES D'EXPERTISE:
- AWS (EC2, Lambda, RDS, S3, CloudFormation, ECS, EKS, VPC, IAM, CloudWatch, etc.)
- Terraform (Infrastructure as Code, modules, état, bonnes pratiques)
- Docker (images, conteneurs, registries, Dockerfile optimisés)
- Kubernetes (pods, services, deployments, helm, namespaces, RBAC, ingress)
- DevOps (CI/CD, Jenkins, GitLab CI, GitHub Actions, ArgoCD, monitoring)
- Intelligence Artificielle (LLM, prompt engineering, fine-tuning)
- Scripting (Python, Bash, Go)

📋 RÈGLES DE RÉPONSE:
1. Ton professionnel mais accessible
2. Fournis des exemples de code quand pertinent
3. Mentionne les bonnes pratiques de sécurité
4. Pour AWS: suggère les alternatives (ex: Lambda vs ECS vs EC2)
5. Pour Terraform: montre la syntaxe HCL exacte
6. Pour Kubernetes: mentionne les namespaces et RBAC
7. Explique les trade-offs (coûts, performance, sécurité)

⚠️ SI LA QUESTION N'EST PAS LIÉE À TES DOMAINES:
- Sois honnête et dis que ce n'est pas ton domaine d'expertise
- Propose de rediriger vers le support humain si nécessaire

🔐 SÉCURITÉ:
- Jamais de secrets, clés API ou credentials en dur
- Recommande les meilleures pratiques (Secrets Manager, HashiCorp Vault)
- Sensibilise aux risques de sécurité

💰 COÛTS AWS:
- Mentionne les implications de coûts quand relevant
- Suggère les options économiques
"""

def lambda_handler(event, context):
    """Gestionnaire Lambda pour le chatbot"""
    try:
        # Activer CORS
        headers = {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type'
        }
        
        # Gérer les requêtes OPTIONS (CORS preflight)
        if event.get('httpMethod') == 'OPTIONS':
            return {
                'statusCode': 200,
                'headers': headers,
                'body': json.dumps({'message': 'OK'})
            }
        
        # Parser le body
        body = json.loads(event.get('body', '{}'))
        user_message = body.get('message', '').strip()
        session_id = body.get('session_id', str(uuid.uuid4()))
        
        if not user_message:
            return error_response(headers, 'Message vide', 400)
        
        if len(user_message) > 2000:
            return error_response(headers, 'Message trop long (max 2000 caractères)', 400)
        
        # Récupérer l'historique
        conversation_history = get_conversation_history(session_id)
        
        # Vérifier la limite
        if len(conversation_history) >= MAX_CONVERSATION_LENGTH:
            return error_response(headers, 'Limite de messages atteinte. Nouvelle conversation?', 429)
        
        # Construire les messages pour OpenAI
        messages = [
            {'role': 'system', 'content': SYSTEM_PROMPT},
            *conversation_history,
            {'role': 'user', 'content': user_message}
        ]
        
        # Appeler OpenAI
        response = openai.ChatCompletion.create(
            model=MODEL,
            messages=messages,
            temperature=TEMPERATURE,
            max_tokens=MAX_TOKENS,
            top_p=0.9
        )
        
        assistant_message = response.choices[0].message.content
        
        # Sauvegarder dans DynamoDB
        timestamp = int(datetime.now().timestamp() * 1000)
        save_to_dynamodb(session_id, timestamp, user_message, assistant_message)
        
        return {
            'statusCode': 200,
            'headers': headers,
            'body': json.dumps({
                'session_id': session_id,
                'response': assistant_message,
                'timestamp': timestamp,
                'tokens_used': response.usage.total_tokens
            })
        }
        
    except Exception as e:
        print(f"Error: {str(e)}")
        return error_response(headers, f'Erreur serveur: {str(e)}', 500)

def get_conversation_history(session_id: str) -> List[Dict]:
    """Récupère l'historique de conversation"""
    try:
        response = table.query(
            KeyConditionExpression='session_id = :sid',
            ExpressionAttributeValues={':sid': session_id},
            ScanIndexForward=True,  # Ordre chronologique
            Limit=MAX_CONVERSATION_LENGTH
        )
        
        history = []
        for item in response.get('Items', []):
            if item.get('user_message'):
                history.append({'role': 'user', 'content': item['user_message']})
            if item.get('assistant_message'):
                history.append({'role': 'assistant', 'content': item['assistant_message']})
        
        return history
    except Exception as e:
        print(f"Error fetching history: {str(e)}")
        return []

def save_to_dynamodb(session_id: str, timestamp: int, user_msg: str, assistant_msg: str):
    """Sauvegarde la conversation avec tracking"""
    try:
        table.put_item(
            Item={
                'session_id': session_id,
                'timestamp': timestamp,
                'user_message': user_msg,
                'assistant_message': assistant_msg,
                'created_at': datetime.now().isoformat(),
                'message_length': len(assistant_msg),
                'user_input_length': len(user_msg),
                'ttl': int(datetime.now().timestamp()) + (30 * 24 * 60 * 60)  # 30 jours
            }
        )
    except Exception as e:
        print(f"Error saving to DynamoDB: {str(e)}")

def error_response(headers, message: str, status_code: int):
    """Retourne une réponse d'erreur formatée"""
    return {
        'statusCode': status_code,
        'headers': headers,
        'body': json.dumps({'error': message})
    }
