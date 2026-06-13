class Platformer extends Phaser.Scene {
    constructor() {
        super("platformerScene");
    }

    init() {
        this.enemies = [];
        this.hasPower = false;
        this.projectiles = [];
        this.shootCooldown = 0;
        this.bossProjectiles = [];
        this.boss = null;
        this.gameWon = false;
        this.timer = 0;
        this.finalTime = 0;
        this.spawnX = 30;
        this.spawnY = 345;
        // variables and settings
        this.ACCELERATION = 300;
        this.DRAG = 900;    // DRAG < ACCELERATION = icy slide
        this.physics.world.gravity.y = 1500;
        this.JUMP_VELOCITY = -600;
        this.PARTICLE_VELOCITY = 50;
        this.SCALE = 2.5;
    }

    create() {
        // Create a new tilemap game object which uses 18x18 pixel tiles, and is
        // 45 tiles wide and 25 tiles tall.
        this.map = this.add.tilemap("platformer-level-1", 18, 18, 45, 25);
        this.physics.world.setBounds(0, 0, this.map.widthInPixels, this.map.heightInPixels);

        this.timerText = this.add.text(20, 20, "Time: 0.00", {
            fontSize: "20px",
            fill: "#ffffff"
        });
        this.timerText.setScrollFactor(0);
        this.timerText.setDepth(1000);
        // Add a tileset to the map
        // First parameter: name we gave the tileset in Tiled
        // Second parameter: key for the tilesheet (from this.load.image in Load.js)
        this.tileset = this.map.addTilesetImage("kenny_tilemap_packed", "tilemap_tiles");

        // Create a layer
        this.groundLayer = this.map.createLayer("Ground-n-Platforms", this.tileset, 0, 0);
        this.waterLayer = this.map.createLayer("Water", this.tileset, 0, 0);
        // Make it collidable
        this.groundLayer.setCollisionByProperty({
            collides: true
        });

        // TODO: Add createFromObjects here

        // Find coins in the "Objects" layer in Phaser
        // Look for them by finding objects with the name "coin"
        // Assign the coin texture from the tilemap_sheet sprite sheet
        // Phaser docs:
        // https://newdocs.phaser.io/docs/3.80.0/focus/Phaser.Tilemaps.Tilemap-createFromObjects

        this.coins = this.map.createFromObjects("Objects", {
            name: "coin",
            key: "tilemap_sheet",
            frame: 151
        });


        // TODO: Add turn into Arcade Physics here
        // Since createFromObjects returns an array of regular Sprites, we need to convert 
        // them into Arcade Physics sprites (STATIC_BODY, so they don't move) 
        this.physics.world.enable(this.coins, Phaser.Physics.Arcade.STATIC_BODY);

        // Create a Phaser group out of the array this.coins
        // This will be used for collision detection below.
        this.coinGroup = this.add.group(this.coins);
        
        this.powers = this.map.createFromObjects("Objects", {
            name: "power",
            key: "tilemap_sheet",
            frame: 145
        });

        this.physics.world.enable(this.powers, Phaser.Physics.Arcade.STATIC_BODY);
        this.powerGroup = this.add.group(this.powers);
        // set up player avatar
        my.sprite.player = this.physics.add.sprite(this.spawnX, this.spawnY, "platformer_characters", "tile_0000.png");
        my.sprite.player.setCollideWorldBounds(true);

        // Enable collision handling
        this.physics.add.collider(my.sprite.player, this.groundLayer);

        this.createEnemy(23, 14, 33, 14, "tile_0012.png", 60);
        this.createEnemy(34, 14, 44, 14, "tile_0012.png", 60);
        this.createEnemy(23, 19, 44, 19, "tile_0012.png", 100);

        let bigEnemy = this.createEnemy(49, 13, 94, 13, "tile_0011.png", 300);
        bigEnemy.setScale(2);
        bigEnemy.invincible = true;

        this.enemyGroup = this.add.group(this.enemies);
        this.createBoss();

        this.physics.add.overlap(my.sprite.player, this.enemyGroup, () => {
            this.respawnPlayer();
        });

        // TODO: Add coin collision handler
        // Handle collision detection with coins
        this.physics.add.overlap(my.sprite.player, this.coinGroup, (obj1, obj2) => {
            obj2.destroy(); // remove coin on overlap
        });
        this.physics.add.overlap(my.sprite.player, this.powerGroup, (obj1, obj2) => {
            obj2.destroy();
            this.hasPower = true;
            this.sound.play("powerPickupSound", { volume: 0.6 });

            my.vfx.walking.destroy();

            my.vfx.walking = this.add.particles(0, 0, "kenny-particles", {
                frame: ['light_01.png', 'magic_03.png'],
                scale: {start: 0.03, end: 0.1},
                lifespan: 350,
                alpha: {start: 1, end: 0.1},
            });

            my.vfx.walking.stop();
        });

        // set up Phaser-provided cursor key input
        cursors = this.input.keyboard.createCursorKeys();

        this.rKey = this.input.keyboard.addKey('R');

        this.physics.world.drawDebug = this.physics.world.drawDebug ? false : true
        this.physics.world.debugGraphic.clear()

        // TODO: Add movement vfx here
        my.vfx.walking = this.add.particles(0, 0, "kenny-particles", {
            frame: ['smoke_03.png', 'smoke_09.png'],
            scale: {start: 0.03, end: 0.1},
            lifespan: 350,
            alpha: {start: 1, end: 0.1}, 
        });

        my.vfx.walking.stop();

        // TODO: add camera code here
        this.cameras.main.setBounds(0, 0, this.map.widthInPixels, this.map.heightInPixels);
        this.cameras.main.startFollow(my.sprite.player, true, 0.25, 0.25); // (target, [,roundPixels][,lerpX][,lerpY])
        this.cameras.main.setDeadzone(50, 50);
        this.cameras.main.setZoom(this.SCALE);

    }

    respawnPlayer() {
        if (!this.gameWon) {
            this.sound.play("playerDeathSound", { volume: 0.5 });
        }

        my.sprite.player.x = this.spawnX;
        my.sprite.player.y = this.spawnY;

        my.sprite.player.setVelocity(0, 0);
        my.sprite.player.setAcceleration(0, 0);
    }

    createEnemy(startTileX, startTileY, endTileX, endTileY, frameName, speed) {
        let tileSize = 18;

        let startX = startTileX * tileSize;
        let startY = startTileY * tileSize;
        let endX = endTileX * tileSize;
        let endY = endTileY * tileSize;

        let enemy = this.physics.add.sprite(startX, startY, "platformer_characters", frameName);

        enemy.startX = startX;
        enemy.endX = endX;
        enemy.startY = startY;
        enemy.endY = endY;
        enemy.speed = speed;
        enemy.direction = 1;

        enemy.body.allowGravity = false;
        enemy.setImmovable(true);

        this.enemies.push(enemy);
        return enemy;
    }

    createBoss() {
        let tileSize = 18;

        this.boss = this.physics.add.sprite(
            100 * tileSize,
            12 * tileSize,
            "platformer_characters",
            "tile_0008.png"
        );

        this.boss.setScale(3);
        this.boss.body.allowGravity = false;
        this.boss.setImmovable(true);

        this.boss.startX = 100 * tileSize;
        this.boss.endX = 138 * tileSize;
        this.boss.baseY = 12 * tileSize;
        this.boss.speed = 220;
        this.boss.direction = 1;
        this.boss.health = 10;
        this.boss.mode = "move";
        this.boss.attackTimer = 0;

        this.enemyGroup.add(this.boss);
    }

    updateBoss() {
        if (!this.boss || !this.boss.active || this.gameWon) {
            return;
        }

        let dt = this.game.loop.delta / 1000;
        this.boss.attackTimer += dt;

        if (this.boss.mode == "move") {
            this.boss.x += this.boss.speed * this.boss.direction * dt;

            if (this.boss.x >= this.boss.endX) {
                this.boss.x = this.boss.endX;
                this.boss.direction = -1;
                this.boss.setFlip(true, false);
            }

            if (this.boss.x <= this.boss.startX) {
                this.boss.x = this.boss.startX;
                this.boss.direction = 1;
                this.boss.resetFlip();
            }

            if (this.boss.attackTimer > 2) {
                if (Math.random() < 0.5) {
                    this.boss.mode = "thwumpDown";
                } else {
                    this.shootBossDupes();
                }
                this.boss.attackTimer = 0;
            }
        }

        if (this.boss.mode == "thwumpDown") {
            this.boss.y += 800 * dt;

            if (this.boss.y > my.sprite.player.y - 20) {
                this.boss.mode = "thwumpUp";
            }
        }

        if (this.boss.mode == "thwumpUp") {
            this.boss.y -= 800 * dt;

            if (this.boss.y <= this.boss.baseY) {
                this.boss.y = this.boss.baseY;
                this.boss.mode = "move";
            }
        }
    }

    shootBossDupes() {
        for (let i = 0; i < 3; i++) {
            let dupe = this.physics.add.sprite(
                this.boss.x,
                this.boss.y,
                "platformer_characters",
                "tile_0008.png"
            );

            dupe.setScale(1);
            dupe.body.allowGravity = false;

            let xSpeed = [-250, 0, 250][i];
            dupe.setVelocity(xSpeed, 400);

            this.physics.add.overlap(my.sprite.player, dupe, () => {
                dupe.destroy();
                this.respawnPlayer();
            });

            this.bossProjectiles.push(dupe);
        }
    }

    winGame() {
        if (this.gameWon) {
            return;
        }

        this.gameWon = true;
        this.finalTime = this.timer;

        if (this.boss) {
            this.boss.destroy();
        }

        this.winText = this.add.text(
            game.config.width / 2,
            game.config.height / 2,
            "BOSS DEFEATED\nTime: " + this.finalTime.toFixed(2) + "\nPress R to Restart",
            {
                fontSize: "28px",
                fill: "#ffffff",
                align: "center"
            }
        );

        this.winText.setOrigin(0.5);
        this.winText.setScrollFactor(0);
        this.winText.setDepth(1000);
    }

    updateEnemies() {
        for (let enemy of this.enemies) {
            enemy.x += enemy.speed * enemy.direction * (this.game.loop.delta / 1000);

            if (enemy.x >= enemy.endX) {
                enemy.x = enemy.endX;
                enemy.direction = -1;
                enemy.setFlip(true, false);
            }

            if (enemy.x <= enemy.startX) {
                enemy.x = enemy.startX;
                enemy.direction = 1;
                enemy.resetFlip();
            }
        }

        this.enemies = this.enemies.filter((enemy) => enemy.active);
    }

    update() {
        if (Phaser.Input.Keyboard.JustDown(this.rKey)) {
            this.scene.restart();
            return;
        }

        if (!this.gameWon) {
            this.timer += this.game.loop.delta / 1000;
            this.timerText.setText("Time: " + this.timer.toFixed(2));
        }

        this.updateEnemies();
        this.updateBoss();

        // Clean up boss duplicate projectiles once they leave the map
        this.bossProjectiles = this.bossProjectiles.filter((dupe) => {
            if (!dupe.active || dupe.y > this.map.heightInPixels + 100 || dupe.x < -100 || dupe.x > this.map.widthInPixels + 100) {
                dupe.destroy();
                return false;
            }
            return true;
        });

        if (this.gameWon) {
            return;
        }

        if(cursors.left.isDown) {
            my.sprite.player.setAccelerationX(-this.ACCELERATION);
            my.sprite.player.resetFlip();
            if (this.hasPower) {
                my.sprite.player.anims.play('power-walk', true);
            } else {
                my.sprite.player.anims.play('walk', true);
            }
            // TODO: add particle following code here
            my.vfx.walking.startFollow(my.sprite.player, my.sprite.player.displayWidth/2-10, my.sprite.player.displayHeight/2-5, false);

            my.vfx.walking.setParticleSpeed(this.PARTICLE_VELOCITY, 0);

            // Only play smoke effect if touching the ground

            if (my.sprite.player.body.blocked.down) {

                my.vfx.walking.start();

            }

        } else if(cursors.right.isDown) {
            my.sprite.player.setAccelerationX(this.ACCELERATION);
            my.sprite.player.setFlip(true, false);
            if (this.hasPower) {
                my.sprite.player.anims.play('power-walk', true);
            } else {
                my.sprite.player.anims.play('walk', true);
            }
            // TODO: add particle following code here
            my.vfx.walking.startFollow(my.sprite.player, -my.sprite.player.displayWidth/2+10, my.sprite.player.displayHeight/2-5, false);

            my.vfx.walking.setParticleSpeed(-this.PARTICLE_VELOCITY, 0);

            // Only play smoke effect if touching the ground

            if (my.sprite.player.body.blocked.down) {

                my.vfx.walking.start();

            }

        } else {
            // Set acceleration to 0 and have DRAG take over
            my.sprite.player.setAccelerationX(0);
            my.sprite.player.setDragX(this.DRAG);
            if (this.hasPower) {
                my.sprite.player.anims.play('power-idle');
            } else {
                my.sprite.player.anims.play('idle');
            }
            // TODO: have the vfx stop playing
            my.vfx.walking.stop();
        }

        // player jump
        // note that we need body.blocked rather than body.touching b/c the former applies to tilemap tiles and the latter to the "ground"
        if(!my.sprite.player.body.blocked.down) {
            if (this.hasPower) {
                my.sprite.player.anims.play('power-jump');
            } else {
                my.sprite.player.anims.play('jump');
            }
        }
        if(my.sprite.player.body.blocked.down && Phaser.Input.Keyboard.JustDown(cursors.up)) {
            my.sprite.player.body.setVelocityY(this.JUMP_VELOCITY);
        }

        this.shootCooldown -= 1;

        if (this.hasPower && Phaser.Input.Keyboard.JustDown(cursors.space) && this.shootCooldown <= 0) {
            let projectile = this.physics.add.sprite(
                my.sprite.player.x,
                my.sprite.player.y,
                "kenny-particles",
                "scorch_01.png"
            );

            projectile.setScale(0.05);
            projectile.setVelocityX(my.sprite.player.flipX ? 500 : -500);
            projectile.setVelocityY(0);

            projectile.body.allowGravity = false;

            this.projectiles.push(projectile);
            this.sound.play("playerShootSound", { volume: 0.4 });

            this.physics.add.overlap(projectile, this.enemyGroup, (projectile, enemy) => {
                projectile.destroy();
                projectile.active = false;

                if (enemy == this.boss) {
                    this.boss.health -= 1;

                    if (this.boss.health <= 0) {
                        this.winGame();
                    }
                } else if (!enemy.invincible) {
                    enemy.destroy();
                    enemy.active = false;
                }
            });

            this.shootCooldown = 15;
        }

        this.projectiles = this.projectiles.filter((projectile) => {
            if (!projectile.active || projectile.x < 0 || projectile.x > this.map.widthInPixels) {
                projectile.destroy();
                return false;
            }
            return true;
        });

        let checkpointTile = this.groundLayer.getTileAtWorldXY(
            my.sprite.player.x,
            my.sprite.player.y
        );

        if (!checkpointTile) {
            checkpointTile = this.groundLayer.getTileAtWorldXY(
                my.sprite.player.x,
                my.sprite.player.y + my.sprite.player.displayHeight / 2
            );
        }

        if (!checkpointTile) {
            checkpointTile = this.groundLayer.getTileAtWorldXY(
                my.sprite.player.x,
                my.sprite.player.y - my.sprite.player.displayHeight / 2
            );
        }

        if (checkpointTile && checkpointTile.properties.checkpoint) {
            this.spawnX = my.sprite.player.x;
            this.spawnY = my.sprite.player.y;
        }

        let waterTile = this.waterLayer.getTileAtWorldXY(
            my.sprite.player.x,
            my.sprite.player.y + my.sprite.player.displayHeight / 2
        );

        if (waterTile) {
            this.respawnPlayer();
        }
    }
}