# Chatbot Lambda - DevOps/AWS/IA Assistant

Un chatbot intelligent déployé sur AWS Lambda, spécialisé en DevOps, AWS, Terraform, Docker, Kubernetes et Intelligence Artificielle.

## 🎯 Caractéristiques

- **IA Spécialisée** : Expertise en AWS, Terraform, Docker, Kubernetes, DevOps et IA
- **Serverless** : Déployé sur AWS Lambda avec API Gateway
- **Historique** : Conversations sauvegardées en DynamoDB
- **Widget Responsive** : Interface futuriste avec couleurs AWS
- **Analytics** : Tracking des conversations pour amélioration continue
- **Économique** : gpt-3.5-turbo pour minimiser les coûts

## 📋 Configuration requise

- Compte AWS (Lambda, API Gateway, DynamoDB)
- Clé API OpenAI
- Python 3.11+
- Node.js (optional, pour les tests frontend)

## 🚀 Déploiement

### 1. Créer la table DynamoDB

```bash
aws dynamodb create-table \
  --table-name chatbot-conversations \
  --attribute-definitions \
    AttributeName=session_id,AttributeType=S \
    AttributeName=timestamp,AttributeType=N \
  --key-schema \
    AttributeName=session_id,KeyType=HASH \
    AttributeName=timestamp,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST
