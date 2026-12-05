# Builds the page-audit CLI into a small image:
#   docker run --rm -v "$PWD/exports:/pages:ro" page-audit /pages
FROM rust:1-slim AS build
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release --locked

FROM debian:bookworm-slim
COPY --from=build /src/target/release/page-audit /usr/local/bin/page-audit
USER 65534
ENTRYPOINT ["page-audit"]
