COMPOSE := docker compose

.PHONY: all up down logs ps clean fclean re help

all: up

up:
	@test -f .env || { printf 'Missing .env file. Copy .env.example to .env and set required secrets.\n' >&2; exit 1; }
	$(COMPOSE) up --build -d

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f

ps:
	$(COMPOSE) ps

clean:
	$(COMPOSE) down --remove-orphans

fclean:
	$(COMPOSE) down -v --rmi local --remove-orphans

re: fclean up

help:
	@printf '%s\n' \
		'make / make up - build and start the production stack (Docker Compose)' \
		'make down      - stop and remove containers (keep volumes)' \
		'make logs      - follow container logs' \
		'make ps        - show container status' \
		'make clean     - stop containers and remove orphans' \
		'make fclean    - stop containers, remove volumes and local images' \
		'make re        - clean rebuild and restart the production stack'
