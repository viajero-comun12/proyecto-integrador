# Build stage (Alpine = 40% menos disco y menor uso de RAM)
FROM maven:3.9-eclipse-temurin-17-alpine AS build
WORKDIR /app

ENV MAVEN_OPTS="-Xmx384m"

COPY pom.xml .
COPY src ./src
RUN mvn clean package -DskipTests -q

# Run stage
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

COPY --from=build /app/target/ms-auditoria-java-1.0.0.jar app.jar

EXPOSE 5004

CMD ["java", "-Xmx192m", "-jar", "app.jar"]
