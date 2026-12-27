import { HttpError } from '../api/_lib.js';

export const workflow = (java = 25) => `name: Build

on:
  push:
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: ${java}
      - uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '9.1.0'
      - name: Build
        run: |
          if [ -f pom.xml ]; then
            mvn -B package
          elif [ -f gradlew ]; then
            chmod +x gradlew
            ./gradlew build --stacktrace
          else
            gradle build --stacktrace
          fi
      - uses: actions/upload-artifact@v4
        with:
          name: plugin
          path: |
            build/libs/*.jar
            */build/libs/*.jar
            target/*.jar
          if-no-files-found: error
`;

export function pluginFiles({ name, pkg, language, mc }) {
  const className = String(name || '').trim();
  const packageName = String(pkg || '').trim();
  const version = String(mc || '').trim();
  if (!/^[A-Z][A-Za-z0-9]{1,39}$/.test(className)) throw new HttpError(400, 'Name the plugin like MyPlugin: letters and numbers, starting with a capital.');
  if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(packageName)) throw new HttpError(400, 'Use a package like cc.ayrixmc.myplugin.');
  if (!/^\d+\.\d+(\.\d+)?$/.test(version)) throw new HttpError(400, 'Use a Minecraft version like 26.2 or 1.21.11.');
  const kotlin = language === 'kotlin';
  const old = version.startsWith('1.');
  const java = old ? 21 : 25;
  const api = old ? `${version}-R0.1-SNAPSHOT` : `${version}.build.+`;
  const src = `src/main/${kotlin ? 'kotlin' : 'java'}/${packageName.replace(/\./g, '/')}/${className}.${kotlin ? 'kt' : 'java'}`;

  return {
    java,
    files: {
      '.gitignore': '.gradle/\nbuild/\n.idea/\n*.iml\nout/\nrun/\n',
      '.github/workflows/build.yml': workflow(java),
      'settings.gradle.kts': `rootProject.name = "${className}"\n`,
      'build.gradle.kts': `plugins {
    ${kotlin ? 'kotlin("jvm") version "2.3.0"' : 'java'}
}

group = "${packageName}"
version = "1.0.0"

repositories {
    mavenCentral()
    maven("https://repo.papermc.io/repository/maven-public/")
}

dependencies {
    compileOnly("io.papermc.paper:paper-api:${api}")
}

${kotlin ? `kotlin {\n    jvmToolchain(${java})\n}` : `java {\n    toolchain.languageVersion.set(JavaLanguageVersion.of(${java}))\n}`}

tasks {
    ${kotlin ? 'jar' : 'compileJava {\n        options.encoding = "UTF-8"\n    }\n\n    jar'} {
        archiveFileName.set("${className}.jar")
    }

    processResources {
        val props = mapOf("version" to project.version.toString())
        inputs.properties(props)
        filesMatching("plugin.yml") {
            expand(props)
        }
    }
}
`,
      'src/main/resources/plugin.yml': `name: ${className}
version: '\${version}'
main: ${packageName}.${className}
api-version: '${version}'
${kotlin ? 'libraries:\n  - org.jetbrains.kotlin:kotlin-stdlib:2.3.0\n' : ''}`,
      [src]: kotlin
        ? `package ${packageName}

import org.bukkit.plugin.java.JavaPlugin

class ${className} : JavaPlugin() {

    override fun onEnable() {
        logger.info("${className} enabled")
    }

    override fun onDisable() {
        logger.info("${className} disabled")
    }
}
`
        : `package ${packageName};

import org.bukkit.plugin.java.JavaPlugin;

public final class ${className} extends JavaPlugin {

    @Override
    public void onEnable() {
        getLogger().info("${className} enabled");
    }

    @Override
    public void onDisable() {
        getLogger().info("${className} disabled");
    }
}
`,
    },
  };
}
