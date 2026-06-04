# 🏡 Smart Home IoT App

[![React Native](https://img.shields.io/badge/React_Native-0.81-61DAFB?logo=react&logoColor=black&style=for-the-badge)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo-54-000020?logo=expo&logoColor=white&style=for-the-badge)](https://expo.dev/)
[![MQTT](https://img.shields.io/badge/MQTT-HiveMQ-660066?logo=hivemq&logoColor=white&style=for-the-badge)](https://www.hivemq.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Database-3ECF8E?logo=supabase&logoColor=white&style=for-the-badge)](https://supabase.com/)

Um aplicativo mobile de alto desempenho desenvolvido com **React Native** e **Expo** para automação residencial. O projeto integra comunicação bidirecional em tempo real via **MQTT** com uma estratégia de **persistência híbrida (Local-First + Cloud Sync)** utilizando **AsyncStorage** e **Supabase**, oferecendo uma interface premium em Dark Mode com componentes animados nativos.

---

## 📐 Arquitetura de Fluxo de Dados

O diagrama abaixo ilustra como os dados de telemetria e os comandos de controle fluem de forma assíncrona entre os dispositivos físicos, o aplicativo móvel, o cache local e o banco de dados na nuvem:

```mermaid
graph TD
    %% Nós de Origem
    MQTT[Broker MQTT <br> HiveMQ Cloud]
    
    %% Aplicativo
    subgraph Mobile App [Smart Home IoT App]
        App[React Native App.js]
        Gauges[Custom Gauges <br> UI Animada]
        History[Histórico de Atividades <br> UI List]
        Chart[Gráfico Comparativo <br> Barras Agrupadas Custom]
        AsyncStore[(AsyncStorage <br> Cache Local)]
    end
    
    %% Nuvem
    subgraph Cloud [Infraestrutura Cloud]
        Supabase[(Supabase Database <br> Table: sensor_history)]
    end

    %% Relações de Telemetria
    MQTT -->|1. Evento Telemetria <br> casa/temp ou umid| App
    App -->|2. Escrita Imediata| AsyncStore
    App -->|3. UI Reativa| Gauges & History & Chart
    App -->|4. Sync Assíncrono - POST| Supabase

    %% Relações de Inicialização/Sync/Analytics
    App -->|a. Carrega Estado Anterior| AsyncStore
    AsyncStore -->|b. Restaura UI Inicial| Gauges
    App -->|c. Background Fetch - GET| Supabase
    Supabase -->|d. Mescla Diferenças| AsyncStore
    Chart -->|x. Busca Período - GET| Supabase
    Chart -->|y. Fallback Offline| AsyncStore
```

---

## ⚡ Destaques de Engenharia & Arquitetura

- **Gráficos Circulares Customizados**: Desenvolvidos do zero usando apenas `View` e `Animated` nativos. Evita dependências pesadas e garante alta performance.
- **Gráfico de Barras Agrupadas**: Desenvolvido sob medida com rolagem horizontal para períodos de 7, 30, 60 e 90 dias. Exibe Temperatura (vermelho), Umidade (azul) e Tempo de Luz (amarelo).
- **Tendência com Suavização**: Compara a média da primeira metade do período com a segunda. Evita que picos isolados de um único dia distorçam a real tendência.
- **Estratégia Cache-First (Offline)**: Prioriza escrita/leitura local via `AsyncStorage` para latência zero. A sincronização com o Supabase roda em background de forma assíncrona.
- **Rehidratação no Cold-Start**: Recupera do banco em segundo plano as leituras registradas enquanto o app estava fechado, mantendo o histórico sem lacunas.

---

## 🛠️ Stack Tecnológica

- **Framework**: [Expo SDK 54](https://expo.dev/) / [React Native 0.81](https://reactnative.dev/)
- **Protocolo de Comunicação**: MQTT sobre WebSockets Seguro (`react_native_mqtt`)
- **Persistência Local**: `@react-native-async-storage/async-storage`
- **Banco de Dados**: [Supabase](https://supabase.com/) (PostgreSQL c/ REST API nativa)
- **Biblioteca de Ícones**: `react-native-vector-icons`

---

## ⚙️ Configuração do Ambiente

1. Clone o repositório para a sua máquina local:
   ```bash
   git clone <URL_DO_REPOSITORIO>
   cd MyIoTProject
   ```

2. Instale as dependências:
   ```bash
   npm install
   ```

3. Duplique o arquivo `.env.example` e renomeie-o para `.env` na raiz do projeto:
   ```bash
   cp .env.example .env
   ```

4. Configure as variáveis de ambiente necessárias:
   ```env
   EXPO_PUBLIC_MQTT_HOST=xxxxxxxx.s1.eu.hivemq.cloud
   EXPO_PUBLIC_MQTT_PORT=8884
   EXPO_PUBLIC_MQTT_USER=seu_usuario
   EXPO_PUBLIC_MQTT_PASS=sua_senha
   EXPO_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=sua_anon_key_do_supabase
   ```

> [!WARNING]
> **Atenção sobre Segurança (`EXPO_PUBLIC_`):**
> Variáveis de ambiente prefixadas com `EXPO_PUBLIC_` são injetadas no bundle JavaScript no momento do build. Qualquer usuário final que possua o aplicativo instalado pode expor esses segredos através de engenharia reversa do código.
> 
> * **Recomendação**: Use chaves com políticas rígidas de acesso (como a chave anônima do Supabase combinada com RLS - Row Level Security no banco). Nunca insira chaves de administração globais (`service_role` ou senhas mestras de infraestrutura) aqui.

---

## 🏃 Como Executar

Execute o servidor de desenvolvimento do Expo Metro:

```bash
npm start
```

No menu interativo do console, você pode:
* Pressionar `a` para abrir no emulador **Android**.
* Pressionar `i` para abrir no simulador **iOS**.
* Pressionar `w` para abrir no navegador **Web**.
* Utilizar o aplicativo **Expo Go** no celular para escanear o QR Code gerado e rodar no dispositivo físico em tempo real.
